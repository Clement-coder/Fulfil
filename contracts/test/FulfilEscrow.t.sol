// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {FulfilEscrow} from "../src/FulfilEscrow.sol";
import {ERC20Mock} from "./mocks/ERC20Mock.sol";

contract FulfilEscrowTest is Test {
    FulfilEscrow internal escrow;
    ERC20Mock internal token;

    address internal owner;
    uint256 internal attesterPk = 0xA11CE;
    address internal attester;
    address internal payer = address(0xA11CE0);
    address internal operator = address(0xB0B);
    address internal agent = address(0xA6E0);

    uint256 internal constant CHALLENGE = 1 hours;

    function setUp() public {
        owner = address(this);
        attester = vm.addr(attesterPk);
        token = new ERC20Mock("tUSD8", "tUSD8", 8);
        escrow = new FulfilEscrow(address(token), attester, CHALLENGE);
        vm.warp(1_700_000_000);
    }

    function _fundPayer(uint256 amount) internal {
        token.mint(payer, amount);
        vm.prank(payer);
        token.approve(address(escrow), type(uint256).max);
    }

    function _registerAndStakeOp(uint256 amount) internal {
        vm.prank(operator);
        escrow.registerOperator();
        token.mint(operator, amount);
        vm.prank(operator);
        token.approve(address(escrow), type(uint256).max);
        vm.prank(operator);
        escrow.stake(amount);
    }

    function _signReceipt(
        uint256 intentId,
        bytes32 receiptHash
    ) internal view returns (uint8 v, bytes32 r, bytes32 s) {
        FulfilEscrow.Intent memory it = escrow.getIntent(intentId);
        bytes32 structHash = keccak256(
            abi.encode(
                escrow.RECEIPT_TYPEHASH(),
                intentId,
                it.payer,
                it.operator,
                it.token,
                it.amount,
                it.beneficiaryHash,
                it.deadline,
                receiptHash
            )
        );
        bytes32 digest = keccak256(abi.encodePacked("\x19\x01", escrow.domainSeparator(), structHash));
        (v, r, s) = vm.sign(attesterPk, digest);
    }

    function test_fullHappyPath() public {
        _fundPayer(1000e8);
        _registerAndStakeOp(1000e8);

        uint256 intentId = 1;
        bytes32 bh = keccak256("beneficiary");

        vm.prank(payer);
        escrow.createIntent(intentId, 100e8, bh, uint64(block.timestamp + 1 days), 0);

        vm.prank(payer);
        escrow.fundIntent(intentId);

        vm.prank(operator);
        escrow.acceptIntent(intentId);

        bytes32 receiptHash = keccak256("receipt");
        (uint8 v, bytes32 r, bytes32 s) = _signReceipt(intentId, receiptHash);
        escrow.submitReceipt(intentId, receiptHash, v, r, s);

        vm.warp(block.timestamp + CHALLENGE + 1);
        escrow.releaseToOperator(intentId);

        FulfilEscrow.Intent memory it = escrow.getIntent(intentId);
        assertEq(uint8(it.status), uint8(FulfilEscrow.IntentStatus.Settled));
        assertEq(token.balanceOf(operator), 100e8);
        assertEq(token.balanceOf(address(escrow)), 1000e8);
    }

    function test_revertBadSignature() public {
        _fundPayer(10e8);
        _registerAndStakeOp(10e8);

        uint256 intentId = 4;
        vm.prank(payer);
        escrow.createIntent(intentId, 10e8, bytes32(0), uint64(block.timestamp + 1 days), 0);
        vm.prank(payer);
        escrow.fundIntent(intentId);
        vm.prank(operator);
        escrow.acceptIntent(intentId);

        bytes32 receiptHash = keccak256("r");
        (uint8 v, bytes32 r, bytes32 s) = _signReceipt(intentId, receiptHash);
        // flip v
        vm.expectRevert(FulfilEscrow.InvalidSignature.selector);
        escrow.submitReceipt(intentId, receiptHash, v == 27 ? uint8(28) : uint8(27), r, s);
    }
}
