// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {PlotPassEscrow} from "../src/PlotPassEscrow.sol";
import {PlotPassCertificate} from "../src/PlotPassCertificate.sol";
import {PlotPassLib} from "../src/PlotPassLib.sol";
import {MockProcessor} from "../src/mocks/MockProcessor.sol";
import {MockERC20} from "../src/mocks/MockERC20.sol";
import {ReentrantReceiver} from "../src/mocks/ReentrantReceiver.sol";

contract PlotPassEscrowTest is Test {
    MockProcessor internal proc;
    PlotPassEscrow internal escrow;
    PlotPassCertificate internal cert;
    MockERC20 internal token;

    address internal alice = address(0xA11CE);
    address internal bob = address(0xB0B);

    // Palisades: slope 2, rain 0, soil 1, water 2, disturbed 1 → packed 0x192 → bytes 0x9201, score 9 class 2 High
    bytes internal palisades = hex"9201";
    // Awka western ridge: slope 3, rain 3, soil 2, water 0, disturbed 0 → 0x2f
    bytes internal awka = hex"2f00";

    int32 internal constant PAL_LAT = 34_045_000;
    int32 internal constant PAL_LNG = -118_532_500;
    int32 internal constant AWKA_LAT = 6_167_920;
    int32 internal constant AWKA_LNG = 7_016_800;

    bytes32 internal palPlot;
    bytes32 internal palSources;
    bytes32 internal awkaPlot;
    bytes32 internal awkaSources;

    string internal constant VERSION = "plotpass-score.v1";
    string internal constant PAL_SOURCES_JSON =
        '{"slope":{"source":"Open-Meteo Elevation (Copernicus GLO-90)","collected":"2026-12-01"},"rain":{"source":"Open-Meteo Archive, calendar year 2025","collected":"2025"},"soil":{"source":"SoilGrids 0-5 cm (ISRIC WMS)","collected":"2026-12-01"},"water":{"source":"OpenStreetMap","collected":"2026-12-01"}}';

    function setUp() public {
        proc = new MockProcessor();
        cert = new PlotPassCertificate(address(proc), 7, VERSION);
        escrow = new PlotPassEscrow(address(proc), 7, address(cert));
        token = new MockERC20();
        vm.deal(alice, 100 ether);
        token.mint(alice, 1_000 ether);
        palPlot = PlotPassLib.plotIdFromCoords(PAL_LAT, PAL_LNG);
        palSources = PlotPassLib.sourcesHash(PAL_SOURCES_JSON);
        awkaPlot = PlotPassLib.plotIdFromCoords(AWKA_LAT, AWKA_LNG);
        awkaSources = keccak256("awka-sources-v1");
    }

    function _lock(address from, address ben, bytes memory bins, uint8 cap, bytes32 plot, bytes32 sources, uint256 value)
        internal
        returns (uint256 id)
    {
        vm.prank(from);
        id = escrow.lock{value: value}(ben, bins, cap, uint64(block.timestamp + 1 days), address(0), 0, plot, sources);
    }

    function testReferenceMatchesKnownPresets() public pure {
        (uint8 s, uint8 k) = PlotPassLib.referenceScore(0x192);
        assertEq(s, 9);
        assertEq(k, 2);
        (s, k) = PlotPassLib.referenceScore(0x2f);
        assertEq(s, 11);
        assertEq(k, 2);
    }

    function testMockEvalMatchesReference_all512() public view {
        for (uint16 p; p < 512; p++) {
            bytes memory input = _pack9(p);
            bytes memory out = proc.eval(7, input);
            (uint8 s, uint8 k) = PlotPassLib.unpackOutput(out);
            (uint8 rs, uint8 rk) = PlotPassLib.referenceScore(p);
            assertEq(s, rs);
            assertEq(k, rk);
        }
    }

    function testPreviewPalisadesHigh() public view {
        (uint8 s, uint8 k) = escrow.preview(palisades);
        assertEq(s, 9);
        assertEq(k, 2);
    }

    function testLockNativeAndClaimReleaseWhenClassAtOrUnderCap() public {
        uint256 id = _lock(alice, bob, palisades, 2, palPlot, palSources, 1 ether);
        assertEq(address(escrow).balance, 1 ether);
        uint256 bobBefore = bob.balance;
        escrow.claim(id);
        assertEq(bob.balance, bobBefore + 1 ether);
        assertEq(address(escrow).balance, 0);
        (,,,,,,, bool settled,,) = escrow.deposits(id);
        assertTrue(settled);
    }

    function testLockNativeAndClaimRefundWhenClassAboveCap() public {
        uint256 aliceBefore = alice.balance;
        uint256 id = _lock(alice, bob, palisades, 1, palPlot, palSources, 2 ether);
        assertEq(alice.balance, aliceBefore - 2 ether);
        escrow.claim(id);
        assertEq(alice.balance, aliceBefore);
        assertEq(bob.balance, 0);
    }

    function testClaimAfterDeadlineRefundsEvenIfClassWouldRelease() public {
        uint256 id = _lock(alice, bob, palisades, 3, palPlot, palSources, 1 ether);
        vm.warp(block.timestamp + 1 days + 1);
        uint256 aliceBefore = alice.balance;
        escrow.claim(id);
        assertEq(alice.balance, aliceBefore + 1 ether);
        assertEq(bob.balance, 0);
    }

    function testCannotClaimTwice() public {
        uint256 id = _lock(alice, bob, palisades, 2, palPlot, palSources, 1 ether);
        escrow.claim(id);
        vm.expectRevert(PlotPassEscrow.AlreadySettled.selector);
        escrow.claim(id);
    }

    function testLockERC20AndClaim() public {
        vm.startPrank(alice);
        token.approve(address(escrow), 10 ether);
        uint256 id = escrow.lock(bob, palisades, 2, uint64(block.timestamp + 1 days), address(token), 10 ether, palPlot, palSources);
        vm.stopPrank();
        assertEq(token.balanceOf(address(escrow)), 10 ether);
        escrow.claim(id);
        assertEq(token.balanceOf(bob), 10 ether);
    }

    function testLockRevertsWithoutConfig() public {
        PlotPassEscrow bare = new PlotPassEscrow(address(0), 0, address(0));
        vm.prank(alice);
        vm.expectRevert(PlotPassEscrow.NotConfigured.selector);
        bare.lock{value: 1 ether}(bob, palisades, 2, uint64(block.timestamp + 1 days), address(0), 0, palPlot, palSources);
    }

    function testLockRevertsPastDeadlineAndZeroBeneficiary() public {
        vm.startPrank(alice);
        vm.expectRevert(PlotPassEscrow.BadArgs.selector);
        escrow.lock{value: 1 ether}(address(0), palisades, 2, uint64(block.timestamp + 1 days), address(0), 0, palPlot, palSources);
        vm.expectRevert(PlotPassEscrow.BadArgs.selector);
        escrow.lock{value: 1 ether}(bob, palisades, 2, uint64(block.timestamp), address(0), 0, palPlot, palSources);
        vm.expectRevert(PlotPassEscrow.BadArgs.selector);
        escrow.lock{value: 1 ether}(bob, palisades, 4, uint64(block.timestamp + 1 days), address(0), 0, palPlot, palSources);
        vm.stopPrank();
    }

    function testLockRevertsZeroPlotIdOrSourcesHash() public {
        vm.startPrank(alice);
        vm.expectRevert(PlotPassEscrow.BadArgs.selector);
        escrow.lock{value: 1 ether}(bob, palisades, 2, uint64(block.timestamp + 1 days), address(0), 0, bytes32(0), palSources);
        vm.expectRevert(PlotPassEscrow.BadArgs.selector);
        escrow.lock{value: 1 ether}(bob, palisades, 2, uint64(block.timestamp + 1 days), address(0), 0, palPlot, bytes32(0));
        vm.stopPrank();
    }

    function testLockBindsPlotIdAndSourcesHash() public {
        uint256 id = _lock(alice, bob, palisades, 2, palPlot, palSources, 1 ether);
        (
            address depositor,
            address beneficiary,
            ,
            uint96 amount,
            bytes memory bins,
            uint8 maxClass,
            ,
            bool settled,
            bytes32 plot,
            bytes32 sources
        ) = escrow.deposits(id);
        assertEq(depositor, alice);
        assertEq(beneficiary, bob);
        assertEq(amount, 1 ether);
        assertEq(bins, palisades);
        assertEq(maxClass, 2);
        assertFalse(settled);
        assertEq(plot, palPlot);
        assertEq(sources, palSources);
    }

    function testDepositImmutableAfterLockAndClaim() public {
        uint256 id = _lock(alice, bob, palisades, 2, palPlot, palSources, 1 ether);
        escrow.claim(id);
        (
            address depositor,
            address beneficiary,
            ,
            uint96 amount,
            bytes memory bins,
            uint8 maxClass,
            ,
            bool settled,
            bytes32 plot,
            bytes32 sources
        ) = escrow.deposits(id);
        assertEq(depositor, alice);
        assertEq(beneficiary, bob);
        assertEq(amount, 1 ether);
        assertEq(bins, palisades);
        assertEq(maxClass, 2);
        assertTrue(settled);
        assertEq(plot, palPlot);
        assertEq(sources, palSources);
        // A second lock is a new id; it cannot rewrite the first deposit's bins, cap, plotId or sourcesHash.
        uint256 id2 = _lock(alice, bob, awka, 1, awkaPlot, awkaSources, 1 ether);
        assertEq(id2, id + 1);
        (, , , , bytes memory binsAgain, uint8 capAgain, , , bytes32 plotAgain, bytes32 sourcesAgain) = escrow.deposits(id);
        assertEq(binsAgain, palisades);
        assertEq(capAgain, 2);
        assertEq(plotAgain, palPlot);
        assertEq(sourcesAgain, palSources);
    }

    function testMintCertificateFromDepositUsesBoundIds() public {
        uint256 id = _lock(alice, bob, palisades, 2, palPlot, palSources, 1 ether);
        vm.prank(alice);
        uint256 tokenId = escrow.mintCertificate(id, alice, PAL_LAT, PAL_LNG, VERSION);
        PlotPassCertificate.Verification memory v = cert.verify(tokenId);
        assertEq(v.tokenOwner, alice);
        assertEq(v.packedBins, palisades);
        assertEq(v.plotId, palPlot);
        assertEq(v.sourcesHash, palSources);
        assertEq(v.latE6, PAL_LAT);
        assertEq(v.lngE6, PAL_LNG);
        assertEq(v.score, 9);
        assertEq(v.klass, 2);
        assertEq(v.circuitId, 7);
        assertEq(v.circuitVersion, VERSION);
        assertTrue(v.valid);
        // A stranger cannot mint from this deposit, and cannot substitute bins because mintCertificate reads the deposit.
        vm.prank(address(0xBAD));
        vm.expectRevert(PlotPassEscrow.NotAuthorized.selector);
        escrow.mintCertificate(id, address(0xBAD), PAL_LAT, PAL_LNG, VERSION);
    }

    function testReentrancyOnClaimIsBlocked() public {
        ReentrantReceiver recv = new ReentrantReceiver();
        uint256 id = _lock(alice, address(recv), palisades, 2, palPlot, palSources, 1 ether);
        recv.set(address(escrow), id);
        recv.arm();
        vm.expectRevert(PlotPassEscrow.TransferFailed.selector);
        escrow.claim(id);
    }

    function testMintCertificateStoresEvalAndVerify() public {
        vm.prank(alice);
        uint256 tokenId = cert.mint(palisades, palPlot, PAL_LAT, PAL_LNG, palSources, VERSION);
        assertEq(cert.ownerOf(tokenId), alice);
        PlotPassCertificate.Verification memory v = cert.verify(tokenId);
        assertEq(v.tokenOwner, alice);
        assertEq(v.issuer, address(this));
        assertEq(v.circuitId, 7);
        assertEq(v.circuitVersion, VERSION);
        assertEq(v.packedBins, palisades);
        assertEq(v.score, 9);
        assertEq(v.klass, 2);
        assertEq(v.plotId, palPlot);
        assertEq(v.latE6, PAL_LAT);
        assertEq(v.lngE6, PAL_LNG);
        assertEq(v.sourcesHash, palSources);
        assertEq(v.assessedAt, uint64(block.timestamp));
        assertFalse(v.revoked);
        assertEq(v.supersededBy, 0);
        assertTrue(v.valid);
        string memory uri = cert.tokenURI(tokenId);
        assertTrue(bytes(uri).length > 20);
    }

    function testMintRevertsOnZeroPlotOrSources() public {
        vm.startPrank(alice);
        vm.expectRevert(PlotPassCertificate.BadArgs.selector);
        cert.mint(palisades, bytes32(0), PAL_LAT, PAL_LNG, palSources, VERSION);
        vm.expectRevert(PlotPassCertificate.BadArgs.selector);
        cert.mint(palisades, palPlot, PAL_LAT, PAL_LNG, bytes32(0), VERSION);
        vm.expectRevert(PlotPassCertificate.BadArgs.selector);
        cert.mint("", palPlot, PAL_LAT, PAL_LNG, palSources, VERSION);
        vm.stopPrank();
    }

    function testCertificateTransfer() public {
        vm.prank(alice);
        uint256 tokenId = cert.mint(awka, awkaPlot, AWKA_LAT, AWKA_LNG, awkaSources, VERSION);
        vm.prank(alice);
        cert.transferFrom(alice, bob, tokenId);
        assertEq(cert.ownerOf(tokenId), bob);
        PlotPassCertificate.Verification memory v = cert.verify(tokenId);
        assertEq(v.score, 11);
        assertEq(v.klass, 2);
        assertEq(v.tokenOwner, bob);
        assertEq(v.plotId, awkaPlot);
    }

    function testRevokeOnlyIssuer() public {
        vm.prank(alice);
        uint256 tokenId = cert.mint(palisades, palPlot, PAL_LAT, PAL_LNG, palSources, VERSION);
        vm.prank(alice);
        vm.expectRevert(PlotPassCertificate.NotOwner.selector);
        cert.revoke(tokenId);
        cert.revoke(tokenId);
        PlotPassCertificate.Verification memory v = cert.verify(tokenId);
        assertTrue(v.revoked);
        assertFalse(v.valid);
        assertEq(v.packedBins, palisades);
        assertEq(v.plotId, palPlot);
        assertEq(v.sourcesHash, palSources);
        assertEq(v.score, 9);
        vm.expectRevert(PlotPassCertificate.AlreadyRevoked.selector);
        cert.revoke(tokenId);
    }

    function testSupersedeOnlyIssuerAndSamePlot() public {
        vm.prank(alice);
        uint256 tokenId = cert.mint(palisades, palPlot, PAL_LAT, PAL_LNG, palSources, VERSION);
        vm.prank(alice);
        vm.expectRevert(PlotPassCertificate.NotOwner.selector);
        cert.supersede(tokenId, awka, palPlot, PAL_LAT, PAL_LNG, palSources, VERSION);

        vm.expectRevert(PlotPassCertificate.PlotMismatch.selector);
        cert.supersede(tokenId, awka, awkaPlot, AWKA_LAT, AWKA_LNG, awkaSources, VERSION);

        uint256 newId = cert.supersede(tokenId, palisades, palPlot, PAL_LAT, PAL_LNG, keccak256("updated-sources"), "plotpass-score.v1-rebake");
        PlotPassCertificate.Verification memory oldV = cert.verify(tokenId);
        PlotPassCertificate.Verification memory newV = cert.verify(newId);
        assertTrue(oldV.revoked);
        assertEq(oldV.supersededBy, newId);
        assertFalse(oldV.valid);
        assertEq(oldV.plotId, palPlot);
        assertEq(oldV.sourcesHash, palSources);
        assertEq(newV.tokenOwner, alice);
        assertTrue(newV.valid);
        assertEq(newV.plotId, palPlot);
        assertEq(newV.sourcesHash, keccak256("updated-sources"));
        assertEq(newV.circuitVersion, "plotpass-score.v1-rebake");
        assertEq(newV.packedBins, palisades);

        vm.expectRevert(PlotPassCertificate.AlreadyRevoked.selector);
        cert.supersede(tokenId, palisades, palPlot, PAL_LAT, PAL_LNG, palSources, VERSION);
    }

    function testRevokeAndSupersedeUnknownToken() public {
        vm.expectRevert(PlotPassCertificate.UnknownToken.selector);
        cert.revoke(99);
        vm.expectRevert(PlotPassCertificate.UnknownToken.selector);
        cert.supersede(99, palisades, palPlot, PAL_LAT, PAL_LNG, palSources, VERSION);
        vm.expectRevert(PlotPassCertificate.UnknownToken.selector);
        cert.verify(99);
    }

    function testCertificateFieldsImmutableAfterMint() public {
        vm.warp(1_700_000_000);
        vm.prank(alice);
        uint256 tokenId = cert.mint(palisades, palPlot, PAL_LAT, PAL_LNG, palSources, VERSION);
        PlotPassCertificate.Verification memory before_ = cert.verify(tokenId);
        cert.revoke(tokenId);
        PlotPassCertificate.Verification memory after_ = cert.verify(tokenId);
        assertEq(after_.packedBins, before_.packedBins);
        assertEq(after_.plotId, before_.plotId);
        assertEq(after_.sourcesHash, before_.sourcesHash);
        assertEq(after_.latE6, before_.latE6);
        assertEq(after_.lngE6, before_.lngE6);
        assertEq(after_.score, before_.score);
        assertEq(after_.klass, before_.klass);
        assertEq(after_.circuitId, before_.circuitId);
        assertEq(after_.circuitVersion, before_.circuitVersion);
        assertEq(after_.assessedAt, 1_700_000_000);
        assertEq(after_.issuer, before_.issuer);
        assertTrue(after_.revoked);
        assertFalse(after_.valid);
    }

    function testPlotIdHelpers() public view {
        assertEq(cert.plotIdFromCoords(PAL_LAT, PAL_LNG), palPlot);
        assertEq(cert.plotIdFromParcel("AWKA-SOUTH-WR"), PlotPassLib.plotIdFromParcel("AWKA-SOUTH-WR"));
        assertTrue(palPlot != awkaPlot);
        assertTrue(palPlot != bytes32(0));
    }

    function testSetConfigOnlyOwner() public {
        vm.prank(alice);
        vm.expectRevert(PlotPassEscrow.NotOwner.selector);
        escrow.setConfig(address(proc), 9);
        escrow.setConfig(address(proc), 9);
        assertEq(escrow.circuitId(), 9);
        vm.prank(alice);
        vm.expectRevert(PlotPassCertificate.NotOwner.selector);
        cert.setCircuitVersion("x");
        cert.setCircuitVersion("plotpass-score.v2");
        assertEq(cert.circuitVersion(), "plotpass-score.v2");
    }

    function _pack9(uint16 packed) internal pure returns (bytes memory out) {
        out = new bytes(2);
        out[0] = bytes1(uint8(packed));
        out[1] = bytes1(uint8(packed >> 8));
    }
}
