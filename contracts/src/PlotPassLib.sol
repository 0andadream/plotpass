// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @notice Packing helpers that match js/circuit.js and circuit/build.mjs.
library PlotPassLib {
    uint8 internal constant N_IN = 9;
    uint8 internal constant N_OUT = 7;

    function bitAt(bytes memory data, uint256 i) internal pure returns (bool) {
        if ((i >> 3) >= data.length) return false;
        return ((uint8(data[i >> 3]) >> (i & 7)) & 1) == 1;
    }

    function unpackInput(bytes memory data) internal pure returns (uint16 packed) {
        for (uint256 i; i < N_IN; i++) {
            if (bitAt(data, i)) packed |= uint16(1 << i);
        }
    }

    function unpackOutput(bytes memory data) internal pure returns (uint8 score, uint8 klass) {
        uint16 bits;
        for (uint256 i; i < N_OUT; i++) {
            if (bitAt(data, i)) bits |= uint16(1 << i);
        }
        score = uint8(bits & 31);
        klass = uint8((bits >> 5) & 3);
    }

    /// @dev Local reference. Must stay identical to js/circuit.js.
    function referenceScore(uint16 packed) internal pure returns (uint8 score, uint8 klass) {
        uint8 slope = uint8(packed & 3);
        uint8 rain = uint8((packed >> 2) & 3);
        uint8 soil = uint8((packed >> 4) & 3);
        uint8 water = uint8((packed >> 6) & 3);
        uint8 disturbed = uint8((packed >> 8) & 1);
        score = uint8(2 * slope + rain + soil + water + 2 * disturbed);
        if (score <= 4) klass = 0;
        else if (score <= 8) klass = 1;
        else if (score <= 12) klass = 2;
        else klass = 3;
    }

    function packOutput(uint8 score, uint8 klass) internal pure returns (bytes memory out) {
        uint8 b = uint8((score & 31) | ((klass & 3) << 5));
        out = new bytes(1);
        out[0] = bytes1(b);
    }

    function plotIdFromCoords(int32 latE6, int32 lngE6) internal pure returns (bytes32) {
        return keccak256(abi.encode(latE6, lngE6));
    }

    function plotIdFromParcel(string memory parcelRef) internal pure returns (bytes32) {
        return keccak256(abi.encodePacked("parcel:", parcelRef));
    }

    function sourcesHash(string memory sourcesJson) internal pure returns (bytes32) {
        return keccak256(bytes(sourcesJson));
    }
}
