// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {PlotPassEscrow} from "../src/PlotPassEscrow.sol";
import {PlotPassCertificate} from "../src/PlotPassCertificate.sol";

/// @notice Deploy escrow and the certificate NFT after the PlotPass circuit is taped out.
///         The deployer never puts a private key in the repo. Matt runs this from a fresh wallet.
///
///   export PATH="$HOME/.foundry/bin:$PATH"
///   cd contracts
///   forge script script/Deploy.s.sol:DeployScript --rpc-url https://rpc.xlayer.tech --broadcast --private-key $PLOT_PASS_KEY
///
/// Env:
///   PLOT_PASS_EVAL_TARGET  circuits contract that exposes eval(uint256,bytes)
///   PLOT_PASS_CIRCUIT_ID   circuit id of plotpass-score after tape-out
contract DeployScript is Script {
    function run() external {
        address evalTarget = vm.envAddress("PLOT_PASS_EVAL_TARGET");
        uint256 circuitId = vm.envUint("PLOT_PASS_CIRCUIT_ID");
        require(evalTarget != address(0), "PLOT_PASS_EVAL_TARGET");
        require(circuitId != 0, "PLOT_PASS_CIRCUIT_ID");

        vm.startBroadcast();
        PlotPassEscrow escrow = new PlotPassEscrow(evalTarget, circuitId);
        PlotPassCertificate cert = new PlotPassCertificate(evalTarget, circuitId);
        vm.stopBroadcast();

        console.log("PlotPassEscrow", address(escrow));
        console.log("PlotPassCertificate", address(cert));
        console.log("evalTarget", evalTarget);
        console.log("circuitId", circuitId);
    }
}
