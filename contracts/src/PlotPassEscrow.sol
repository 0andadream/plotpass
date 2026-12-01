// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ITapeOutEval} from "./ITapeOutEval.sol";
import {PlotPassLib} from "./PlotPassLib.sol";

interface IERC20 {
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
}

/// @title PlotPassEscrow
/// @notice Locks native OKB or an ERC-20 against packed PlotPass bins and a max class.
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
    }

    ITapeOutEval public evalTarget;
    uint256 public circuitId;
    address public owner;
    uint256 public nextId = 1;
    mapping(uint256 => Deposit) public deposits;

    uint256 private _locked = 1;

    event ConfigSet(address evalTarget, uint256 circuitId);
    event Locked(
        uint256 indexed id,
        address indexed depositor,
        address indexed beneficiary,
        address token,
        uint256 amount,
        bytes packedBins,
        uint8 maxClass,
        uint64 deadline
    );
    event Settled(uint256 indexed id, uint8 score, uint8 klass, address paidTo, bool released);

    error NotOwner();
    error Reentrant();
    error NotConfigured();
    error BadArgs();
    error UnknownDeposit();
    error AlreadySettled();
    error TransferFailed();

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

    function preview(bytes calldata packedBins) external view returns (uint8 score, uint8 klass) {
        if (address(evalTarget) == address(0)) revert NotConfigured();
        bytes memory out = evalTarget.eval(circuitId, packedBins);
        (score, klass) = PlotPassLib.unpackOutput(out);
    }

    /// @param token address(0) and msg.value for native OKB; otherwise `amount` is pulled via transferFrom.
    function lock(
        address beneficiary,
        bytes calldata packedBins,
        uint8 maxClass,
        uint64 deadline,
        address token,
        uint256 amount
    ) external payable nonReentrant returns (uint256 id) {
        if (address(evalTarget) == address(0)) revert NotConfigured();
        if (beneficiary == address(0) || packedBins.length == 0 || maxClass > 3) revert BadArgs();
        if (deadline <= block.timestamp) revert BadArgs();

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
            settled: false
        });
        emit Locked(id, msg.sender, beneficiary, token, paid, packedBins, maxClass, deadline);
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

    function _pay(address token, address to, uint256 amount) internal {
        if (token == address(0)) {
            (bool ok,) = to.call{value: amount}("");
            if (!ok) revert TransferFailed();
        } else if (!IERC20(token).transfer(to, amount)) {
            revert TransferFailed();
        }
    }
}
