// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "forge-std/interfaces/IERC20.sol";

/// @title FulfilEscrow
/// @notice MVP escrow for stablecoin (tUSD8) -> local currency settlement with bonded operators and attested receipts.
contract FulfilEscrow {
    /*//////////////////////////////////////////////////////////////
                                 TYPES
    //////////////////////////////////////////////////////////////*/

    enum IntentStatus {
        None,
        Created,
        Funded,
        Accepted,
        Settled,
        Refunded,
        Disputed,
        Expired,
        Cancelled
    }

    struct Operator {
        uint256 staked;
        uint256 reserved;
        bool registered;
    }

    struct Intent {
        address payer;
        address operator;
        address token;
        uint256 amount;
        uint256 released;
        bytes32 beneficiaryHash;
        uint64 deadline;
        uint64 challengeEndsAt;
        IntentStatus status;
        bytes32 receiptHash;
        uint256 mandateId;
    }

    struct Mandate {
        address agent;
        address payer;
        uint256 maxPerIntent;
        uint256 maxTotal;
        uint256 usedTotal;
        uint64 expiresAt;
        bool revoked;
    }

    /*//////////////////////////////////////////////////////////////
                                 STORAGE
    //////////////////////////////////////////////////////////////*/

    IERC20 public immutable stableToken;
    address public owner;
    address public attester;
    uint256 public challengePeriod;

    uint256 public nextIntentId;
    uint256 public nextMandateId;

    bytes32 public constant EIP712_DOMAIN_TYPEHASH =
        keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)");
    bytes32 public constant RECEIPT_TYPEHASH = keccak256(
        "Receipt(uint256 intentId,address payer,address operator,address token,uint256 amount,bytes32 beneficiaryHash,uint64 deadline,bytes32 receiptHash)"
    );

    bytes32 private immutable _DOMAIN_SEPARATOR;
    string public constant EIP712_NAME = "FulfilEscrow";
    string public constant EIP712_VERSION = "1";

    mapping(bytes32 => Intent) private _intents;
    mapping(uint256 => Mandate) public mandates;
    /** Fast lookup from payer + agent to the mandate they agreed on. */
    mapping(address => mapping(address => uint256)) public mandateIdOf;
    mapping(address => Operator) public operators;
    mapping(bytes32 => bool) public usedReceiptHash;

    /*//////////////////////////////////////////////////////////////
                                 EVENTS
    //////////////////////////////////////////////////////////////*/

    event OwnerUpdated(address indexed previousOwner, address indexed newOwner);
    event AttesterUpdated(address indexed previousAttester, address indexed newAttester);
    event ChallengePeriodUpdated(uint256 oldPeriod, uint256 newPeriod);

    event OperatorRegistered(address indexed operator, uint256 timestamp);
    event OperatorStaked(address indexed operator, uint256 amount, uint256 newStaked, uint256 newReserved, uint256 timestamp);
    event OperatorUnstaked(address indexed operator, uint256 amount, uint256 newStaked, uint256 newReserved, uint256 timestamp);

    event MandateCreated(
        uint256 indexed mandateId,
        address indexed agent,
        address indexed payer,
        uint256 maxPerIntent,
        uint256 maxTotal,
        uint64 expiresAt,
        uint256 timestamp
    );
    event MandateRevoked(uint256 indexed mandateId, address indexed payer, uint256 timestamp);

    event IntentCreated(
        uint256 indexed intentId,
        address indexed payer,
        address operator,
        address indexed token,
        uint256 amount,
        bytes32 beneficiaryHash,
        uint64 deadline,
        uint256 mandateId,
        uint256 timestamp
    );
    event IntentFunded(uint256 indexed intentId, address indexed payer, uint256 amount, uint256 timestamp);
    event IntentAccepted(uint256 indexed intentId, address indexed operator, uint256 reservedAfter, uint256 timestamp);
    event IntentCancelled(uint256 indexed intentId, address indexed payer, uint256 timestamp);
    event IntentExpired(uint256 indexed intentId, uint256 timestamp);
    event ReceiptSubmitted(
        uint256 indexed intentId,
        address indexed attester,
        address indexed operator,
        bytes32 receiptHash,
        uint64 challengeEndsAt,
        uint256 timestamp
    );
    event IntentSettled(
        uint256 indexed intentId,
        address indexed operator,
        address indexed payer,
        uint256 payoutToOperator,
        bytes32 receiptHash,
        uint256 timestamp
    );
    event IntentRefunded(
        uint256 indexed intentId, address indexed payer, address indexed operator, uint256 amount, uint256 timestamp
    );
    event IntentDisputed(uint256 indexed intentId, address indexed by, uint256 timestamp);
    event OperatorSlashed(
        address indexed operator, address indexed by, uint256 amount, uint256 newStaked, uint256 timestamp
    );

    /*//////////////////////////////////////////////////////////////
                                 ERRORS
    //////////////////////////////////////////////////////////////*/

    error NotOwner();
    error NotPayer();
    error NotOperator();
    error NotAttester();
    error ZeroAddress();
    error ZeroAmount();
    error InvalidDeadline();
    error IntentExists();
    error IntentNotFound();
    error BadStatus(IntentStatus have, IntentStatus want);
    error OperatorNotRegistered();
    error InsufficientBond();
    error MandateInvalid();
    error MandateExceeded();
    error ChallengeNotElapsed();
    error ChallengeAlreadySet();
    error AlreadyTerminal();
    error NothingToWithdraw();
    error TransferFailed();
    error InvalidSignature();
    error ReceiptAlreadyUsed();
    error ReceiptIntentMismatch();

    /*//////////////////////////////////////////////////////////////
                               MODIFIERS
    //////////////////////////////////////////////////////////////*/

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    /*//////////////////////////////////////////////////////////////
                              CONSTRUCTOR
    //////////////////////////////////////////////////////////////*/

    constructor(address _stableToken, address _attester, uint256 _challengePeriodSeconds) {
        if (_stableToken == address(0) || _attester == address(0)) revert ZeroAddress();
        stableToken = IERC20(_stableToken);
        owner = msg.sender;
        attester = _attester;
        challengePeriod = _challengePeriodSeconds;
        _DOMAIN_SEPARATOR = _computeDomainSeparator();
        emit OwnerUpdated(address(0), msg.sender);
        emit AttesterUpdated(address(0), _attester);
        emit ChallengePeriodUpdated(0, _challengePeriodSeconds);
    }

    function _computeDomainSeparator() internal view returns (bytes32) {
        return keccak256(
            abi.encode(
                EIP712_DOMAIN_TYPEHASH,
                keccak256(bytes(EIP712_NAME)),
                keccak256(bytes(EIP712_VERSION)),
                block.chainid,
                address(this)
            )
        );
    }

    function domainSeparator() external view returns (bytes32) {
        return _DOMAIN_SEPARATOR;
    }

    /*//////////////////////////////////////////////////////////////
                             ADMIN
    //////////////////////////////////////////////////////////////*/

    function setAttester(address _attester) external onlyOwner {
        if (_attester == address(0)) revert ZeroAddress();
        emit AttesterUpdated(attester, _attester);
        attester = _attester;
    }

    function setChallengePeriod(uint256 _seconds) external onlyOwner {
        emit ChallengePeriodUpdated(challengePeriod, _seconds);
        challengePeriod = _seconds;
    }

    function transferOwnership(address _owner) external onlyOwner {
        if (_owner == address(0)) revert ZeroAddress();
        emit OwnerUpdated(owner, _owner);
        owner = _owner;
    }

    /*//////////////////////////////////////////////////////////////
                           OPERATOR + BOND
    //////////////////////////////////////////////////////////////*/

    function registerOperator() external {
        Operator storage op = operators[msg.sender];
        op.registered = true;
        emit OperatorRegistered(msg.sender, block.timestamp);
    }

    function stake(uint256 amount) external {
        if (amount == 0) revert ZeroAmount();
        Operator storage op = operators[msg.sender];
        if (!op.registered) revert OperatorNotRegistered();
        if (!stableToken.transferFrom(msg.sender, address(this), amount)) revert TransferFailed();
        op.staked += amount;
        emit OperatorStaked(msg.sender, amount, op.staked, op.reserved, block.timestamp);
    }

    function unstake(uint256 amount) external {
        if (amount == 0) revert ZeroAmount();
        Operator storage op = operators[msg.sender];
        if (!op.registered) revert OperatorNotRegistered();
        uint256 freeBond = op.staked - op.reserved;
        if (amount > freeBond) revert InsufficientBond();
        op.staked -= amount;
        if (!stableToken.transfer(msg.sender, amount)) revert TransferFailed();
        emit OperatorUnstaked(msg.sender, amount, op.staked, op.reserved, block.timestamp);
    }

    /*//////////////////////////////////////////////////////////////
                             MANDATES
    //////////////////////////////////////////////////////////////*/

    function createMandate(address agent, uint256 maxPerIntent, uint256 maxTotal, uint64 expiresAt)
        external
        returns (uint256 mandateId)
    {
        if (agent == address(0)) revert ZeroAddress();
        if (expiresAt <= block.timestamp) revert InvalidDeadline();
        mandateId = ++nextMandateId;
        mandates[mandateId] = Mandate({
            agent: agent,
            payer: msg.sender,
            maxPerIntent: maxPerIntent,
            maxTotal: maxTotal,
            usedTotal: 0,
            expiresAt: expiresAt,
            revoked: false
        });
        mandateIdOf[msg.sender][agent] = mandateId;
        emit MandateCreated(mandateId, agent, msg.sender, maxPerIntent, maxTotal, expiresAt, block.timestamp);
    }

    function revokeMandate(uint256 mandateId) external {
        Mandate storage m = mandates[mandateId];
        if (m.payer != msg.sender) revert NotPayer();
        m.revoked = true;
        emit MandateRevoked(mandateId, msg.sender, block.timestamp);
    }

    function _validateAndConsumeMandate(uint256 mandateId, address caller, uint256 amount) internal {
        Mandate storage m = mandates[mandateId];
        if (m.payer == address(0)) revert MandateInvalid();
        if (m.revoked) revert MandateInvalid();
        if (block.timestamp > m.expiresAt) revert MandateInvalid();
        if (caller != m.agent) revert MandateInvalid();
        if (amount > m.maxPerIntent) revert MandateExceeded();
        if (m.usedTotal + amount > m.maxTotal) revert MandateExceeded();
        m.usedTotal += amount;
    }

    /*//////////////////////////////////////////////////////////////
                               INTENTS
    //////////////////////////////////////////////////////////////*/

    function createIntent(
        uint256 intentId,
        uint256 amount,
        bytes32 beneficiaryHash,
        uint64 deadline,
        uint256 mandateId
    ) external returns (uint256) {
        if (amount == 0) revert ZeroAmount();
        if (deadline <= block.timestamp) revert InvalidDeadline();
        if (_intents[bytes32(intentId)].status != IntentStatus.None) revert IntentExists();

        address payer = msg.sender;
        if (mandateId != 0) {
            _validateAndConsumeMandate(mandateId, msg.sender, amount);
            payer = mandates[mandateId].payer;
        }

        _intents[bytes32(intentId)] = Intent({
            payer: payer,
            operator: address(0),
            token: address(stableToken),
            amount: amount,
            released: 0,
            beneficiaryHash: beneficiaryHash,
            deadline: deadline,
            challengeEndsAt: 0,
            status: IntentStatus.Created,
            receiptHash: bytes32(0),
            mandateId: mandateId
        });

        emit IntentCreated(
            intentId,
            payer,
            address(0),
            address(stableToken),
            amount,
            beneficiaryHash,
            deadline,
            mandateId,
            block.timestamp
        );
        return intentId;
    }

    function fundIntent(uint256 intentId) external {
        Intent storage it = _intents[bytes32(intentId)];
        if (it.status == IntentStatus.None) revert IntentNotFound();
        if (it.status != IntentStatus.Created) revert BadStatus(it.status, IntentStatus.Created);

        // The payer normally funds their own intent. An agent may fund it under a
        // live mandate the payer pre-approved; funds still come from the payer.
        if (msg.sender != it.payer) {
            if (it.mandateId == 0) revert NotPayer();
            Mandate storage m = mandates[it.mandateId];
            if (m.agent != msg.sender || m.revoked || block.timestamp > m.expiresAt) revert NotPayer();
        }

        if (!stableToken.transferFrom(it.payer, address(this), it.amount)) revert TransferFailed();
        it.status = IntentStatus.Funded;
        emit IntentFunded(intentId, it.payer, it.amount, block.timestamp);
    }

    function cancelIntent(uint256 intentId) external {
        Intent storage it = _intents[bytes32(intentId)];
        if (it.status == IntentStatus.None) revert IntentNotFound();
        if (msg.sender != it.payer) revert NotPayer();
        if (it.status != IntentStatus.Created) revert BadStatus(it.status, IntentStatus.Created);
        it.status = IntentStatus.Cancelled;
        emit IntentCancelled(intentId, msg.sender, block.timestamp);
    }

    function acceptIntent(uint256 intentId) external {
        Intent storage it = _intents[bytes32(intentId)];
        if (it.status == IntentStatus.None) revert IntentNotFound();
        if (it.status != IntentStatus.Funded) revert BadStatus(it.status, IntentStatus.Funded);
        if (block.timestamp > it.deadline) revert InvalidDeadline();

        Operator storage op = operators[msg.sender];
        if (!op.registered) revert OperatorNotRegistered();
        if (op.staked < op.reserved + it.amount) revert InsufficientBond();

        op.reserved += it.amount;
        it.operator = msg.sender;
        it.status = IntentStatus.Accepted;
        emit IntentAccepted(intentId, msg.sender, op.reserved, block.timestamp);
    }

    function _hashTypedDataV4(bytes32 structHash) internal view returns (bytes32) {
        return keccak256(abi.encodePacked("\x19\x01", _DOMAIN_SEPARATOR, structHash));
    }

    /// @notice Submit EIP-712 signed receipt from authorized attester.
    function submitReceipt(uint256 intentId, bytes32 receiptHash, uint8 v, bytes32 r, bytes32 s) external {
        Intent storage it = _intents[bytes32(intentId)];
        if (it.status == IntentStatus.None) revert IntentNotFound();
        if (it.status != IntentStatus.Accepted && it.status != IntentStatus.Disputed) {
            revert BadStatus(it.status, IntentStatus.Accepted);
        }
        if (it.challengeEndsAt != 0) revert ChallengeAlreadySet();
        if (usedReceiptHash[receiptHash]) revert ReceiptAlreadyUsed();

        bytes32 structHash = keccak256(
            abi.encode(
                RECEIPT_TYPEHASH,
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
        bytes32 digest = _hashTypedDataV4(structHash);
        address signer = ecrecover(digest, v, r, s);
        if (signer == address(0) || signer != attester) revert InvalidSignature();

        usedReceiptHash[receiptHash] = true;
        it.receiptHash = receiptHash;
        it.challengeEndsAt = uint64(block.timestamp + challengePeriod);
        emit ReceiptSubmitted(intentId, signer, it.operator, receiptHash, it.challengeEndsAt, block.timestamp);
    }

    function markDisputed(uint256 intentId) external {
        Intent storage it = _intents[bytes32(intentId)];
        if (it.status == IntentStatus.None) revert IntentNotFound();
        if (msg.sender != it.payer && msg.sender != owner) revert NotPayer();
        if (it.status != IntentStatus.Accepted) revert BadStatus(it.status, IntentStatus.Accepted);
        it.status = IntentStatus.Disputed;
        emit IntentDisputed(intentId, msg.sender, block.timestamp);
    }

    function _settle(uint256 intentId, Intent storage it) internal {
        it.status = IntentStatus.Settled;
        Operator storage op = operators[it.operator];
        op.reserved -= it.amount;

        if (!stableToken.transfer(it.operator, it.amount)) revert TransferFailed();
        emit IntentSettled(intentId, it.operator, it.payer, it.amount, it.receiptHash, block.timestamp);
    }

    function releaseToOperator(uint256 intentId) external {
        Intent storage it = _intents[bytes32(intentId)];
        if (it.status == IntentStatus.None) revert IntentNotFound();
        if (it.receiptHash == bytes32(0)) revert BadStatus(it.status, IntentStatus.Accepted);
        if (it.challengeEndsAt == 0 || block.timestamp < it.challengeEndsAt) revert ChallengeNotElapsed();
        if (it.status != IntentStatus.Accepted && it.status != IntentStatus.Disputed) {
            revert BadStatus(it.status, IntentStatus.Accepted);
        }
        if (it.status == IntentStatus.Disputed && msg.sender != owner) revert NotOwner();

        _settle(intentId, it);
    }

    /// @notice Payer confirms the local payout arrived; releases without waiting for the challenge window.
    function confirmDelivery(uint256 intentId) external {
        Intent storage it = _intents[bytes32(intentId)];
        if (it.status == IntentStatus.None) revert IntentNotFound();
        if (msg.sender != it.payer) revert NotPayer();
        if (it.receiptHash == bytes32(0)) revert BadStatus(it.status, IntentStatus.Accepted);
        if (it.status != IntentStatus.Accepted && it.status != IntentStatus.Disputed) {
            revert BadStatus(it.status, IntentStatus.Accepted);
        }
        _settle(intentId, it);
    }

    function refundPayer(uint256 intentId) external {
        Intent storage it = _intents[bytes32(intentId)];
        if (it.status == IntentStatus.None) revert IntentNotFound();
        if (
            it.status == IntentStatus.Settled || it.status == IntentStatus.Refunded || it.status == IntentStatus.Expired
        ) {
            revert AlreadyTerminal();
        }

        bool expired = block.timestamp > it.deadline;
        bool canRefund = false;

        if (expired && (it.status == IntentStatus.Funded || it.status == IntentStatus.Accepted)) {
            canRefund = true;
        } else if (
            msg.sender == owner && (it.status == IntentStatus.Disputed || it.status == IntentStatus.Accepted || it.status == IntentStatus.Funded)
        ) {
            canRefund = true;
        } else if (msg.sender == it.payer && it.status == IntentStatus.Funded) {
            canRefund = true;
        }

        if (!canRefund) revert BadStatus(it.status, IntentStatus.Funded);

        address prevOp = it.operator;
        if (it.operator != address(0)) {
            Operator storage op = operators[it.operator];
            if (op.reserved >= it.amount) op.reserved -= it.amount;
            it.operator = address(0);
        }

        if (expired) {
            it.status = IntentStatus.Expired;
            emit IntentExpired(intentId, block.timestamp);
        } else {
            it.status = IntentStatus.Refunded;
        }

        if (it.amount > 0) {
            uint256 amt = it.amount;
            it.amount = 0;
            if (!stableToken.transfer(it.payer, amt)) revert TransferFailed();
            emit IntentRefunded(intentId, it.payer, prevOp, amt, block.timestamp);
        } else {
            emit IntentRefunded(intentId, it.payer, prevOp, 0, block.timestamp);
        }
    }

    function slashOperator(address operatorAddr, uint256 amount) external onlyOwner {
        if (amount == 0) revert ZeroAmount();
        Operator storage op = operators[operatorAddr];
        if (op.staked < amount) revert InsufficientBond();
        op.staked -= amount;
        if (!stableToken.transfer(owner, amount)) revert TransferFailed();
        emit OperatorSlashed(operatorAddr, msg.sender, amount, op.staked, block.timestamp);
    }

    /*//////////////////////////////////////////////////////////////
                             VIEWS
    //////////////////////////////////////////////////////////////*/

    function getIntent(uint256 intentId) external view returns (Intent memory) {
        Intent memory it = _intents[bytes32(intentId)];
        if (it.status == IntentStatus.None) revert IntentNotFound();
        return it;
    }

    function getOperator(address opAddr) external view returns (Operator memory) {
        return operators[opAddr];
    }

    function getMandateFor(address payer, address agent) external view returns (uint256 id, Mandate memory mandate) {
        id = mandateIdOf[payer][agent];
        mandate = mandates[id];
    }
}
