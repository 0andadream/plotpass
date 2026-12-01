// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ITapeOutEval} from "./ITapeOutEval.sol";
import {PlotPassLib} from "./PlotPassLib.sol";
import {PlotPassCertificate} from "./PlotPassCertificate.sol";

interface IERC20 {
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
}

/// @title PlotPassEscrow
/// @notice Locks native OKB or an ERC-20 against packed PlotPass bins, a max class, and a plotId + sourcesHash.
///         Those bindings are immutable after lock: the buyer cannot change the cap or bins, and the seller cannot substitute bins.
///         claim() is a state-changing call that reads TapeOut eval() (a view) and then pays.
contract PlotPassEscrow {
    using PlotPassLib for bytes;

    struct Deposit {
        address depositor;
        address beneficiary;
        address token; // address(0) = native OKB
        uint96 amount;
        bytes packedBins;
        uint8 maxClass;
        uint64 deadline;
        bool settled;
        bytes32 plotId;
        bytes32 sourcesHash;
    }

    ITapeOutEval public evalTarget;
    uint256 public circuitId;
    PlotPassCertificate public certificate;
    address public owner;
    uint256 public nextId = 1;
    mapping(uint256 => Deposit) public deposits;

    uint256 private _locked = 1;

    event ConfigSet(address evalTarget, uint256 circuitId, address certificate);
    event Locked(
        uint256 indexed id,
        address indexed depositor,
        address indexed beneficiary,
        address token,
        uint256 amount,
        bytes packedBins,
        uint8 maxClass,
        uint64 deadline,
        bytes32 plotId,
        bytes32 sourcesHash
    );
    event Settled(uint256 indexed id, uint8 score, uint8 klass, address paidTo, bool released);
    event CertificateMinted(uint256 indexed depositId, uint256 indexed tokenId, address indexed to);

    error NotOwner();
    error Reentrant();
    error NotConfigured();
    error BadArgs();
    error UnknownDeposit();
    error AlreadySettled();
    error TransferFailed();
    error NotAuthorized();

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    modifier nonReentrant() {
        if (_locked != 1) revert Reentrant();
        _locked = 2;
        _;
        _locked = 1;
    }

    constructor(address evalTarget_, uint256 circuitId_, address certificate_) {
        owner = msg.sender;
        evalTarget = ITapeOutEval(evalTarget_);
        circuitId = circuitId_;
        certificate = PlotPassCertificate(certificate_);
        emit ConfigSet(evalTarget_, circuitId_, certificate_);
    }

    function setConfig(address evalTarget_, uint256 circuitId_) external onlyOwner {
        evalTarget = ITapeOutEval(evalTarget_);
        circuitId = circuitId_;
        emit ConfigSet(evalTarget_, circuitId_, address(certificate));
    }

    function setCertificate(address certificate_) external onlyOwner {
        certificate = PlotPassCertificate(certificate_);
        emit ConfigSet(address(evalTarget), circuitId, certificate_);
    }

    function preview(bytes calldata packedBins) external view returns (uint8 score, uint8 klass) {
        if (address(evalTarget) == address(0)) revert NotConfigured();
        bytes memory out = evalTarget.eval(circuitId, packedBins);
        (score, klass) = PlotPassLib.unpackOutput(out);
    }

    /// @param token address(0) and msg.value for native OKB; otherwise `amount` is pulled via transferFrom.
    /// @param plotId keccak of lat/lng E6 or of a parcel ref; bound for the life of the deposit.
    /// @param sourcesHash keccak of the disclosed sources + collection dates JSON; bound for the life of the deposit.
    function lock(
        address beneficiary,
        bytes calldata packedBins,
        uint8 maxClass,
        uint64 deadline,
        address token,
        uint256 amount,
        bytes32 plotId,
        bytes32 sourcesHash
    ) external payable nonReentrant returns (uint256 id) {
        if (address(evalTarget) == address(0)) revert NotConfigured();
        if (beneficiary == address(0) || packedBins.length == 0 || maxClass > 3) revert BadArgs();
        if (deadline <= block.timestamp) revert BadArgs();
        if (plotId == bytes32(0) || sourcesHash == bytes32(0)) revert BadArgs();

        uint256 paid;
        if (token == address(0)) {
            paid = msg.value;
            if (paid == 0 || amount != 0 && amount != paid) revert BadArgs();
        } else {
            if (msg.value != 0 || amount == 0) revert BadArgs();
            paid = amount;
            if (!IERC20(token).transferFrom(msg.sender, address(this), paid)) revert TransferFailed();
        }
        if (paid > type(uint96).max) revert BadArgs();

        id = nextId++;
        deposits[id] = Deposit({
            depositor: msg.sender,
            beneficiary: beneficiary,
            token: token,
            amount: uint96(paid),
            packedBins: packedBins,
            maxClass: maxClass,
            deadline: deadline,
            settled: false,
            plotId: plotId,
            sourcesHash: sourcesHash
        });
        emit Locked(id, msg.sender, beneficiary, token, paid, packedBins, maxClass, deadline, plotId, sourcesHash);
    }

    function claim(uint256 id) external nonReentrant {
        Deposit storage d = deposits[id];
        if (d.depositor == address(0)) revert UnknownDeposit();
        if (d.settled) revert AlreadySettled();
        d.settled = true;

        uint8 score;
        uint8 klass;
        address paidTo;
        bool released;
        if (block.timestamp > d.deadline) {
            paidTo = d.depositor;
            released = false;
        } else {
            bytes memory out = evalTarget.eval(circuitId, d.packedBins);
            (score, klass) = PlotPassLib.unpackOutput(out);
            if (klass <= d.maxClass) {
                paidTo = d.beneficiary;
                released = true;
            } else {
                paidTo = d.depositor;
                released = false;
            }
        }

        uint256 amount = d.amount;
        _pay(d.token, paidTo, amount);
        emit Settled(id, score, klass, paidTo, released);
    }

    /// @notice Mint a certificate using the bins, plotId and sourcesHash bound at lock. The seller cannot pass a different set of bins.
    function mintCertificate(
        uint256 id,
        address to,
        int32 latE6,
        int32 lngE6,
        string calldata version
    ) external returns (uint256 tokenId) {
        Deposit storage d = deposits[id];
        if (d.depositor == address(0)) revert UnknownDeposit();
        if (msg.sender != d.depositor && msg.sender != d.beneficiary && msg.sender != owner) revert NotAuthorized();
        if (address(certificate) == address(0)) revert NotConfigured();
        if (to == address(0)) to = msg.sender;
        tokenId = certificate.mintTo(to, d.packedBins, d.plotId, latE6, lngE6, d.sourcesHash, version);
        emit CertificateMinted(id, tokenId, to);
    }

    function _pay(address token, address to, uint256 amount) internal {
        if (token == address(0)) {
            (bool ok,) = to.call{value: amount}("");
            if (!ok) revert TransferFailed();
        } else if (!IERC20(token).transfer(to, amount)) {
            revert TransferFailed();
        }
    }
}
