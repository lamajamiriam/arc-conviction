// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;
// Conviction voting: backers stake USDC on proposals. Conviction grows the longer stake stays.
// When conviction passes a threshold, the proposal's requested funds are released from the treasury.
contract ArcConviction {
    address public owner;
    uint256 public treasury;
    struct Proposal { address beneficiary; string title; uint256 requested; uint256 totalStaked; uint256 conviction; uint256 lastUpdate; bool executed; uint256 createdAt; }
    Proposal[] public proposals;
    mapping(uint256 => mapping(address => uint256)) public staked;
    event Funded(uint256 amount);
    event ProposalCreated(uint256 indexed id, string title, uint256 requested);
    event Staked(uint256 indexed id, address backer, uint256 amount);
    event Executed(uint256 indexed id, uint256 amount);
    constructor() { owner = msg.sender; }
    function fundTreasury() external payable { treasury += msg.value; emit Funded(msg.value); }
    function create(address beneficiary, string calldata title, uint256 requested) external {
        proposals.push(Proposal(beneficiary, title, requested, 0, 0, block.timestamp, false, block.timestamp));
        emit ProposalCreated(proposals.length-1, title, requested);
    }
    function _updateConviction(uint256 id) internal {
        Proposal storage p = proposals[id];
        uint256 elapsed = block.timestamp - p.lastUpdate;
        // conviction += staked * elapsed (scaled down). decay-free simple model
        p.conviction += p.totalStaked * elapsed / 1 days;
        p.lastUpdate = block.timestamp;
    }
    function stake(uint256 id) external payable {
        require(msg.value > 0, "Amount required");
        _updateConviction(id);
        proposals[id].totalStaked += msg.value;
        staked[id][msg.sender] += msg.value;
        emit Staked(id, msg.sender, msg.value);
    }
    function unstake(uint256 id, uint256 amount) external {
        require(staked[id][msg.sender] >= amount, "Insufficient");
        _updateConviction(id);
        Proposal storage p = proposals[id];
        staked[id][msg.sender] -= amount; p.totalStaked -= amount;
        (bool ok,) = payable(msg.sender).call{value: amount}(""); require(ok,"f");
    }
    // threshold = requested * some factor; here: conviction >= requested (in day-USDC units)
    function conviction(uint256 id) public view returns (uint256) {
        Proposal memory p = proposals[id];
        uint256 elapsed = block.timestamp - p.lastUpdate;
        return p.conviction + p.totalStaked * elapsed / 1 days;
    }
    function threshold(uint256 id) public view returns (uint256) { return proposals[id].requested; }
    function execute(uint256 id) external {
        Proposal storage p = proposals[id];
        require(!p.executed && conviction(id) >= threshold(id) && treasury >= p.requested, "Cannot execute");
        _updateConviction(id);
        p.executed = true; treasury -= p.requested;
        (bool ok,) = payable(p.beneficiary).call{value: p.requested}(""); require(ok,"f");
        emit Executed(id, p.requested);
    }
    function getProposal(uint256 id) external view returns (Proposal memory) { return proposals[id]; }
    function stakedBy(uint256 id, address u) external view returns (uint256) { return staked[id][u]; }
    function totalProposals() external view returns (uint256) { return proposals.length; }
}