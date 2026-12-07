// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {FulfilEscrow} from "../src/FulfilEscrow.sol";

contract DeployFulfilEscrowScript is Script {
    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address stableToken = vm.envAddress("STABLE_TOKEN");
        address attester = vm.envAddress("ATTESTER");
        uint256 challengePeriod = vm.envOr("CHALLENGE_PERIOD_SECONDS", uint256(3600));

        vm.startBroadcast(deployerPrivateKey);
        FulfilEscrow escrow = new FulfilEscrow(stableToken, attester, challengePeriod);
        vm.stopBroadcast();
        console2.log("FulfilEscrow deployed at:", address(escrow));
    }
}
