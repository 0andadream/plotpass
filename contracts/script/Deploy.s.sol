// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {PlotPassEscrow} from "../src/PlotPassEscrow.sol";
import {PlotPassCertificate} from "../src/PlotPassCertificate.sol";

/// @notice Deploy the certificate NFT, then escrow, after the PlotPass circuit is taped out.
///         The deployer never puts a private key in the repo. Matt runs this from a fresh wallet.
///
///   export PATH="$HOME/.foundry/bin:$PATH"
///   cd contracts
///   forge script script/Deploy.s.sol:DeployScript --rpc-url https://rpc.xlayer.tech --broadcast --private-key $PLOT_PASS_KEY
///
/// Env:
///   PLOT_PASS_EVAL_TARGET        circuits contract that exposes eval(uint256,bytes)
///   PLOT_PASS_CIRCUIT_ID         circuit id of plotpass-score after tape-out
///   PLOT_PASS_CIRCUIT_VERSION    optional, default plotpass-score.v1
contract DeployScript is Script {
    function run() external {
        address evalTarget = vm.envAddress("PLOT_PASS_EVAL_TARGET");
        uint256 circuitId = vm.envUint("PLOT_PASS_CIRCUIT_ID");
        string memory circuitVersion = vm.envOr("PLOT_PASS_CIRCUIT_VERSION", string("plotpass-score.v1"));
        require(evalTarget != address(0), "PLOT_PASS_EVAL_TARGET");
        require(circuitId != 0, "PLOT_PASS_CIRCUIT_ID");

        vm.startBroadcast();
        PlotPassCertificate cert = new PlotPassCertificate(evalTarget, circuitId, circuitVersion);
        PlotPassEscrow escrow = new PlotPassEscrow(evalTarget, circuitId, address(cert));
        vm.stopBroadcast();

        console.log("PlotPassCertificate", address(cert));
        console.log("PlotPassEscrow", address(escrow));
        console.log("evalTarget", evalTarget);
        console.log("circuitId", circuitId);
        console.log("circuitVersion", circuitVersion);
    }
}
