// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IEscrowClaim {
    function claim(uint256 id) external;
}

contract ReentrantReceiver {
    IEscrowClaim public escrow;
    uint256 public id;
    bool public attack;

    function set(address escrow_, uint256 id_) external {
        escrow = IEscrowClaim(escrow_);
        id = id_;
    }

    function arm() external {
        attack = true;
    }

    receive() external payable {
        if (attack) {
            attack = false;
            escrow.claim(id);
        }
    }
}
