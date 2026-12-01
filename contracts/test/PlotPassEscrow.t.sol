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
    // Awka western ridge: slope 3, rain 3, soil 2, water 0, disturbed 0 → 0x2f → bytes 0x2f00? 0x2f is 8 bits, bit 8 is 0 so 0x2f or 0x2f00
    // 3 | (3<<2) | (2<<4) | (0<<6) | (0<<8) = 3+12+32 = 47 = 0x2f
    bytes internal awka = hex"2f00";

    function setUp() public {
        proc = new MockProcessor();
        escrow = new PlotPassEscrow(address(proc), 7);
        cert = new PlotPassCertificate(address(proc), 7);
        token = new MockERC20();
        vm.deal(alice, 100 ether);
        token.mint(alice, 1_000 ether);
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
        vm.prank(alice);
        uint256 id = escrow.lock{value: 1 ether}(bob, palisades, 2, uint64(block.timestamp + 1 days), address(0), 0);
        assertEq(address(escrow).balance, 1 ether);
        uint256 bobBefore = bob.balance;
        escrow.claim(id);
        assertEq(bob.balance, bobBefore + 1 ether);
        assertEq(address(escrow).balance, 0);
        (,,,,,,, bool settled) = escrow.deposits(id);
        assertTrue(settled);
    }

    function testLockNativeAndClaimRefundWhenClassAboveCap() public {
        // Palisades is High (2). Moderate cap is 1 → refund alice
        uint256 aliceBefore = alice.balance;
        vm.prank(alice);
        uint256 id = escrow.lock{value: 2 ether}(bob, palisades, 1, uint64(block.timestamp + 1 days), address(0), 0);
        assertEq(alice.balance, aliceBefore - 2 ether);
        escrow.claim(id);
        assertEq(alice.balance, aliceBefore);
        assertEq(bob.balance, 0);
    }

    function testClaimAfterDeadlineRefundsEvenIfClassWouldRelease() public {
        vm.prank(alice);
        uint256 id = escrow.lock{value: 1 ether}(bob, palisades, 3, uint64(block.timestamp + 1 days), address(0), 0);
        vm.warp(block.timestamp + 1 days + 1);
        uint256 aliceBefore = alice.balance;
        escrow.claim(id);
        assertEq(alice.balance, aliceBefore + 1 ether);
        assertEq(bob.balance, 0);
    }

    function testCannotClaimTwice() public {
        vm.prank(alice);
        uint256 id = escrow.lock{value: 1 ether}(bob, palisades, 2, uint64(block.timestamp + 1 days), address(0), 0);
        escrow.claim(id);
        vm.expectRevert(PlotPassEscrow.AlreadySettled.selector);
        escrow.claim(id);
    }

    function testLockERC20AndClaim() public {
        vm.startPrank(alice);
        token.approve(address(escrow), 10 ether);
        uint256 id = escrow.lock(bob, palisades, 2, uint64(block.timestamp + 1 days), address(token), 10 ether);
        vm.stopPrank();
        assertEq(token.balanceOf(address(escrow)), 10 ether);
        escrow.claim(id);
        assertEq(token.balanceOf(bob), 10 ether);
    }

    function testLockRevertsWithoutConfig() public {
        PlotPassEscrow bare = new PlotPassEscrow(address(0), 0);
        vm.prank(alice);
        vm.expectRevert(PlotPassEscrow.NotConfigured.selector);
        bare.lock{value: 1 ether}(bob, palisades, 2, uint64(block.timestamp + 1 days), address(0), 0);
    }

    function testLockRevertsPastDeadlineAndZeroBeneficiary() public {
        vm.startPrank(alice);
        vm.expectRevert(PlotPassEscrow.BadArgs.selector);
        escrow.lock{value: 1 ether}(address(0), palisades, 2, uint64(block.timestamp + 1 days), address(0), 0);
        vm.expectRevert(PlotPassEscrow.BadArgs.selector);
        escrow.lock{value: 1 ether}(bob, palisades, 2, uint64(block.timestamp), address(0), 0);
        vm.expectRevert(PlotPassEscrow.BadArgs.selector);
        escrow.lock{value: 1 ether}(bob, palisades, 4, uint64(block.timestamp + 1 days), address(0), 0);
        vm.stopPrank();
    }

    function testReentrancyOnClaimIsBlocked() public {
        ReentrantReceiver recv = new ReentrantReceiver();
        vm.prank(alice);
        uint256 id = escrow.lock{value: 1 ether}(address(recv), palisades, 2, uint64(block.timestamp + 1 days), address(0), 0);
        recv.set(address(escrow), id);
        recv.arm();
        vm.expectRevert(PlotPassEscrow.TransferFailed.selector);
        escrow.claim(id);
    }

    function testMintCertificateStoresEval() public {
        vm.prank(alice);
        uint256 tokenId = cert.mint(palisades);
        assertEq(cert.ownerOf(tokenId), alice);
        (uint256 cid, bytes memory bins, uint8 score, uint8 klass) = cert.records(tokenId);
        assertEq(cid, 7);
        assertEq(bins, palisades);
        assertEq(score, 9);
        assertEq(klass, 2);
        string memory uri = cert.tokenURI(tokenId);
        assertTrue(bytes(uri).length > 20);
    }

    function testCertificateTransfer() public {
        vm.prank(alice);
        uint256 tokenId = cert.mint(awka);
        vm.prank(alice);
        cert.transferFrom(alice, bob, tokenId);
        assertEq(cert.ownerOf(tokenId), bob);
        (,, uint8 score, uint8 klass) = cert.records(tokenId);
        assertEq(score, 11);
        assertEq(klass, 2);
    }

    function testSetConfigOnlyOwner() public {
        vm.prank(alice);
        vm.expectRevert(PlotPassEscrow.NotOwner.selector);
        escrow.setConfig(address(proc), 9);
        escrow.setConfig(address(proc), 9);
        assertEq(escrow.circuitId(), 9);
    }

    function _pack9(uint16 packed) internal pure returns (bytes memory out) {
        out = new bytes(2);
        out[0] = bytes1(uint8(packed));
        out[1] = bytes1(uint8(packed >> 8));
    }
}
