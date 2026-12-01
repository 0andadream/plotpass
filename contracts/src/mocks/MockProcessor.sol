// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ITapeOutEval} from "../ITapeOutEval.sol";
import {PlotPassLib} from "../PlotPassLib.sol";

/// @notice Mirrors js/circuit.js. Used in tests in place of a taped-out TapeOut circuit.
contract MockProcessor is ITapeOutEval {
    function eval(uint256, /* circuitId */ bytes calldata input) external pure returns (bytes memory) {
        uint16 packed = PlotPassLib.unpackInput(input);
        (uint8 score, uint8 klass) = PlotPassLib.referenceScore(packed);
        return PlotPassLib.packOutput(score, klass);
    }
}
