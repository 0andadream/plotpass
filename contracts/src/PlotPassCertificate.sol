// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ITapeOutEval} from "./ITapeOutEval.sol";
import {PlotPassLib} from "./PlotPassLib.sol";

/// @title PlotPassCertificate
/// @notice ERC-721 for an environmental site-risk screening score. Mint runs TapeOut eval()
///         and stores plotId, coordinates, sourcesHash, assessedAt, circuit id and version.
///         Only the issuer (contract owner) can revoke or supersede a token.
contract PlotPassCertificate {
    struct Record {
        uint256 circuitId;
        string circuitVersion;
        bytes packedBins;
        uint8 score;
        uint8 klass;
        bytes32 plotId;
        int32 latE6;
        int32 lngE6;
        bytes32 sourcesHash;
        uint64 assessedAt;
        bool revoked;
        uint256 supersededBy;
        address issuer;
    }

    /// @notice Third-party view of a certificate. `valid` is true only if the token exists, is not revoked, and has not been superseded.
    struct Verification {
        address tokenOwner;
        address issuer;
        uint256 circuitId;
        string circuitVersion;
        bytes packedBins;
        uint8 score;
        uint8 klass;
        bytes32 plotId;
        int32 latE6;
        int32 lngE6;
        bytes32 sourcesHash;
        uint64 assessedAt;
        bool revoked;
        uint256 supersededBy;
        bool valid;
    }

    string public name = "PlotPass Certificate";
    string public symbol = "PLOT";

    ITapeOutEval public evalTarget;
    uint256 public circuitId;
    string public circuitVersion;
    address public owner;
    uint256 public nextId = 1;

    mapping(uint256 => address) private _ownerOf;
    mapping(address => uint256) private _balanceOf;
    mapping(uint256 => address) private _tokenApproval;
    mapping(address => mapping(address => bool)) private _operator;
    mapping(uint256 => Record) public records;

    event ConfigSet(address evalTarget, uint256 circuitId, string circuitVersion);
    event Transfer(address indexed from, address indexed to, uint256 indexed tokenId);
    event Approval(address indexed owner, address indexed spender, uint256 indexed tokenId);
    event ApprovalForAll(address indexed owner, address indexed operator, bool approved);
    event Minted(
        uint256 indexed tokenId,
        address indexed to,
        uint256 circuitId,
        bytes packedBins,
        uint8 score,
        uint8 klass,
        bytes32 plotId,
        bytes32 sourcesHash
    );
    event Revoked(uint256 indexed tokenId);
    event Superseded(uint256 indexed tokenId, uint256 indexed newTokenId);

    error NotOwner();
    error NotConfigured();
    error BadArgs();
    error NotAuthorized();
    error UnknownToken();
    error AlreadyRevoked();
    error AlreadySuperseded();
    error PlotMismatch();

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    constructor(address evalTarget_, uint256 circuitId_, string memory circuitVersion_) {
        owner = msg.sender;
        evalTarget = ITapeOutEval(evalTarget_);
        circuitId = circuitId_;
        circuitVersion = circuitVersion_;
        emit ConfigSet(evalTarget_, circuitId_, circuitVersion_);
    }

    function setConfig(address evalTarget_, uint256 circuitId_) external onlyOwner {
        evalTarget = ITapeOutEval(evalTarget_);
        circuitId = circuitId_;
        emit ConfigSet(evalTarget_, circuitId_, circuitVersion);
    }

    function setCircuitVersion(string calldata circuitVersion_) external onlyOwner {
        circuitVersion = circuitVersion_;
        emit ConfigSet(address(evalTarget), circuitId, circuitVersion_);
    }

    function mint(
        bytes calldata packedBins,
        bytes32 plotId,
        int32 latE6,
        int32 lngE6,
        bytes32 sourcesHash,
        string calldata version
    ) external returns (uint256 tokenId) {
        return _mintTo(msg.sender, packedBins, plotId, latE6, lngE6, sourcesHash, version);
    }

    function mintTo(
        address to,
        bytes calldata packedBins,
        bytes32 plotId,
        int32 latE6,
        int32 lngE6,
        bytes32 sourcesHash,
        string calldata version
    ) external returns (uint256 tokenId) {
        return _mintTo(to, packedBins, plotId, latE6, lngE6, sourcesHash, version);
    }

    function revoke(uint256 tokenId) external onlyOwner {
        if (_ownerOf[tokenId] == address(0)) revert UnknownToken();
        Record storage r = records[tokenId];
        if (r.revoked) revert AlreadyRevoked();
        r.revoked = true;
        emit Revoked(tokenId);
    }

    /// @notice Issuer mints a replacement for the same plotId, marks the old token revoked, and points supersededBy at the new id.
    function supersede(
        uint256 tokenId,
        bytes calldata packedBins,
        bytes32 plotId,
        int32 latE6,
        int32 lngE6,
        bytes32 sourcesHash,
        string calldata version
    ) external onlyOwner returns (uint256 newId) {
        if (_ownerOf[tokenId] == address(0)) revert UnknownToken();
        Record storage old = records[tokenId];
        if (old.revoked) revert AlreadyRevoked();
        if (old.supersededBy != 0) revert AlreadySuperseded();
        if (plotId != old.plotId) revert PlotMismatch();
        address to = _ownerOf[tokenId];
        newId = _mintTo(to, packedBins, plotId, latE6, lngE6, sourcesHash, version);
        old.revoked = true;
        old.supersededBy = newId;
        emit Revoked(tokenId);
        emit Superseded(tokenId, newId);
    }

    function verify(uint256 tokenId) external view returns (Verification memory v) {
        if (_ownerOf[tokenId] == address(0)) revert UnknownToken();
        Record storage r = records[tokenId];
        v.tokenOwner = _ownerOf[tokenId];
        v.issuer = r.issuer;
        v.circuitId = r.circuitId;
        v.circuitVersion = r.circuitVersion;
        v.packedBins = r.packedBins;
        v.score = r.score;
        v.klass = r.klass;
        v.plotId = r.plotId;
        v.latE6 = r.latE6;
        v.lngE6 = r.lngE6;
        v.sourcesHash = r.sourcesHash;
        v.assessedAt = r.assessedAt;
        v.revoked = r.revoked;
        v.supersededBy = r.supersededBy;
        v.valid = !r.revoked && r.supersededBy == 0;
    }

    function plotIdFromCoords(int32 latE6, int32 lngE6) external pure returns (bytes32) {
        return PlotPassLib.plotIdFromCoords(latE6, lngE6);
    }

    function plotIdFromParcel(string calldata parcelRef) external pure returns (bytes32) {
        return PlotPassLib.plotIdFromParcel(parcelRef);
    }

    function balanceOf(address account) external view returns (uint256) {
        if (account == address(0)) revert BadArgs();
        return _balanceOf[account];
    }

    function ownerOf(uint256 tokenId) public view returns (address o) {
        o = _ownerOf[tokenId];
        if (o == address(0)) revert UnknownToken();
    }

    function approve(address spender, uint256 tokenId) external {
        address o = ownerOf(tokenId);
        if (msg.sender != o && !_operator[o][msg.sender]) revert NotAuthorized();
        _tokenApproval[tokenId] = spender;
        emit Approval(o, spender, tokenId);
    }

    function getApproved(uint256 tokenId) external view returns (address) {
        if (_ownerOf[tokenId] == address(0)) revert UnknownToken();
        return _tokenApproval[tokenId];
    }

    function setApprovalForAll(address operator, bool approved) external {
        _operator[msg.sender][operator] = approved;
        emit ApprovalForAll(msg.sender, operator, approved);
    }

    function isApprovedForAll(address account, address operator) external view returns (bool) {
        return _operator[account][operator];
    }

    function transferFrom(address from, address to, uint256 tokenId) public {
        if (to == address(0) || from != ownerOf(tokenId)) revert BadArgs();
        if (msg.sender != from && msg.sender != _tokenApproval[tokenId] && !_operator[from][msg.sender]) {
            revert NotAuthorized();
        }
        _tokenApproval[tokenId] = address(0);
        _balanceOf[from] -= 1;
        _balanceOf[to] += 1;
        _ownerOf[tokenId] = to;
        emit Transfer(from, to, tokenId);
    }

    function safeTransferFrom(address from, address to, uint256 tokenId) external {
        transferFrom(from, to, tokenId);
    }

    function safeTransferFrom(address from, address to, uint256 tokenId, bytes calldata) external {
        transferFrom(from, to, tokenId);
    }

    function supportsInterface(bytes4 id) external pure returns (bool) {
        return id == 0x01ffc9a7 || id == 0x80ac58cd || id == 0x5b5e139f;
    }

    function tokenURI(uint256 tokenId) external view returns (string memory) {
        if (_ownerOf[tokenId] == address(0)) revert UnknownToken();
        Record storage r = records[tokenId];
        return string.concat(
            "data:application/json,{\"name\":\"PlotPass #",
            _u(tokenId),
            "\",\"description\":\"Environmental site-risk screening score from TapeOut eval(). Not a universal land-safety rating.\",\"attributes\":[{\"trait_type\":\"score\",\"value\":",
            _u(r.score),
            "},{\"trait_type\":\"class\",\"value\":",
            _u(r.klass),
            "},{\"trait_type\":\"circuitId\",\"value\":",
            _u(r.circuitId),
            "},{\"trait_type\":\"revoked\",\"value\":",
            r.revoked ? "true" : "false",
            "}]}"
        );
    }

    function _mintTo(
        address to,
        bytes calldata packedBins,
        bytes32 plotId,
        int32 latE6,
        int32 lngE6,
        bytes32 sourcesHash,
        string calldata version
    ) internal returns (uint256 tokenId) {
        if (to == address(0)) revert BadArgs();
        if (address(evalTarget) == address(0)) revert NotConfigured();
        if (packedBins.length == 0 || plotId == bytes32(0) || sourcesHash == bytes32(0)) revert BadArgs();
        bytes memory out = evalTarget.eval(circuitId, packedBins);
        (uint8 score, uint8 klass) = PlotPassLib.unpackOutput(out);
        tokenId = nextId++;
        string memory ver;
        if (bytes(version).length == 0) {
            ver = circuitVersion;
        } else {
            ver = version;
        }
        records[tokenId] = Record({
            circuitId: circuitId,
            circuitVersion: ver,
            packedBins: packedBins,
            score: score,
            klass: klass,
            plotId: plotId,
            latE6: latE6,
            lngE6: lngE6,
            sourcesHash: sourcesHash,
            assessedAt: uint64(block.timestamp),
            revoked: false,
            supersededBy: 0,
            issuer: owner
        });
        _mint(to, tokenId);
        emit Minted(tokenId, to, circuitId, packedBins, score, klass, plotId, sourcesHash);
    }

    function _mint(address to, uint256 tokenId) internal {
        _ownerOf[tokenId] = to;
        _balanceOf[to] += 1;
        emit Transfer(address(0), to, tokenId);
    }

    function _u(uint256 n) internal pure returns (string memory) {
        if (n == 0) return "0";
        uint256 len;
        uint256 m = n;
        while (m != 0) {
            len++;
            m /= 10;
        }
        bytes memory s = new bytes(len);
        while (n != 0) {
            s[--len] = bytes1(uint8(48 + (n % 10)));
            n /= 10;
        }
        return string(s);
    }
}
