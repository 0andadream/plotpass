// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @notice TapeOut circuits contract view. Selector 0x934d06ea.
/// Inputs and outputs are bit-packed LSB-first: bit i is (byte[i >> 3] >> (i & 7)) & 1.
interface ITapeOutEval {
    function eval(uint256 circuitId, bytes calldata input) external view returns (bytes memory);
}
