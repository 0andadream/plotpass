// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ITapeOutEval} from "./ITapeOutEval.sol";
import {PlotPassLib} from "./PlotPassLib.sol";

/// @title PlotPassCertificate
/// @notice Minimal ERC-721. Mint runs TapeOut eval() and stores circuitId, bins, score, and class.
contract PlotPassCertificate {
    struct Record {
        uint256 circuitId;
        bytes packedBins;
        uint8 score;
        uint8 klass;
    }

    string public name = "PlotPass Certificate";
    string public symbol = "PLOT";

    ITapeOutEval public evalTarget;
    uint256 public circuitId;
    address public owner;
    uint256 public nextId = 1;

    mapping(uint256 => address) private _ownerOf;
    mapping(address => uint256) private _balanceOf;
    mapping(uint256 => address) private _tokenApproval;
    mapping(address => mapping(address => bool)) private _operator;
    mapping(uint256 => Record) public records;

    event ConfigSet(address evalTarget, uint256 circuitId);
    event Transfer(address indexed from, address indexed to, uint256 indexed tokenId);
    event Approval(address indexed owner, address indexed spender, uint256 indexed tokenId);
    event ApprovalForAll(address indexed owner, address indexed operator, bool approved);
    event Minted(uint256 indexed tokenId, address indexed to, uint256 circuitId, bytes packedBins, uint8 score, uint8 klass);

    error NotOwner();
    error NotConfigured();
    error BadArgs();
    error NotAuthorized();
    error UnknownToken();

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    constructor(address evalTarget_, uint256 circuitId_) {
        owner = msg.sender;
        evalTarget = ITapeOutEval(evalTarget_);
        circuitId = circuitId_;
        emit ConfigSet(evalTarget_, circuitId_);
    }

    function setConfig(address evalTarget_, uint256 circuitId_) external onlyOwner {
        evalTarget = ITapeOutEval(evalTarget_);
        circuitId = circuitId_;
        emit ConfigSet(evalTarget_, circuitId_);
    }

    function mint(bytes calldata packedBins) external returns (uint256 tokenId) {
        if (address(evalTarget) == address(0)) revert NotConfigured();
        if (packedBins.length == 0) revert BadArgs();
        bytes memory out = evalTarget.eval(circuitId, packedBins);
        (uint8 score, uint8 klass) = PlotPassLib.unpackOutput(out);
        tokenId = nextId++;
        records[tokenId] = Record({
            circuitId: circuitId,
            packedBins: packedBins,
            score: score,
            klass: klass
        });
        _mint(msg.sender, tokenId);
        emit Minted(tokenId, msg.sender, circuitId, packedBins, score, klass);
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
            "\",\"description\":\"On-chain PlotPass certificate. Score and class from TapeOut eval().\",\"attributes\":[{\"trait_type\":\"score\",\"value\":",
            _u(r.score),
            "},{\"trait_type\":\"class\",\"value\":",
            _u(r.klass),
            "},{\"trait_type\":\"circuitId\",\"value\":",
            _u(r.circuitId),
            "}]}"
        );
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
