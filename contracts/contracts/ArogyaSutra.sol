// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract ArogyaSutra {
    enum Designation {
        None,
        Patient,
        Doctor,
        InsuranceProvider
    }

    enum TxStatus {
        Pending,
        Settled
    }

    enum ClaimStatus {
        Pending,
        Approved,
        Rejected
    }

    struct User {
        address wallet;
        Designation designation;
        string name;
        string email;
        uint256 age;
        bool exists;
    }

    struct MedicalRecord {
        uint256 id;
        address doctor;
        string doctorEmail;
        string disease;
        string treatment;
        uint256 charges;
        string ipfsCid;
        uint256 timestamp;
    }

    struct Policy {
        uint256 id;
        address insurer;
        string insurerName;
        string insurerEmail;
        string name;
        uint256 coverValue;
        uint256 yearlyPremium;
        uint256 periodYears;
    }

    struct PatientPolicy {
        uint256 policyId;
        address insurer;
        string insurerName;
        string insurerEmail;
        string policyName;
        uint256 periodYears;
        uint256 remainingCover;
        uint256 yearlyPremium;
        bool active;
    }

    struct BillingTx {
        uint256 id;
        address patient;
        string patientEmail;
        address doctor;
        string doctorEmail;
        uint256 amount;
        TxStatus status;
    }

    struct Claim {
        uint256 id;
        address patient;
        string patientEmail;
        address doctor;
        string doctorEmail;
        uint256 policyId;
        string policyName;
        uint256 amount;
        uint256 txId;
        ClaimStatus status;
    }

    // Conversion: 1 INR = 1e12 wei (0.000001 ETH), keeping local & testnet tx affordable
    uint256 public constant WEI_PER_INR = 1e12;

    mapping(address => User) public users;
    mapping(string => address) public emailToAddress;

    address[] private doctorAddresses;
    address[] private insurerAddresses;
    Policy[] private policies;
    BillingTx[] private transactions;
    Claim[] private claims;

    // patient => records
    mapping(address => MedicalRecord[]) private patientRecords;
    // patient => doctor => hasAccess
    mapping(address => mapping(address => bool)) public doctorAccess;
    mapping(address => address[]) private patientDoctors;
    mapping(address => address[]) private doctorPatients;

    // patient => active policy
    mapping(address => PatientPolicy) public patientPolicies;
    // insurer => customers
    mapping(address => address[]) private insurerCustomers;
    mapping(address => mapping(address => bool)) private isInsurerCustomer;

    // user => transaction IDs
    mapping(address => uint256[]) private userTxIds;
    // insurer => claim IDs
    mapping(address => uint256[]) private insurerClaimIds;

    event UserRegistered(
        address indexed wallet,
        Designation designation,
        string name,
        string email
    );
    event AccessGranted(address indexed patient, address indexed doctor);
    event AccessRevoked(address indexed patient, address indexed doctor);
    event DiagnosisAdded(
        address indexed patient,
        address indexed doctor,
        uint256 charges,
        string ipfsCid
    );
    event PolicyCreated(
        uint256 indexed policyId,
        address indexed insurer,
        string name
    );
    event PolicyPurchased(
        address indexed patient,
        uint256 indexed policyId,
        address indexed insurer
    );
    event BillPaid(uint256 indexed txId, address indexed patient, uint256 amount);
    event ClaimUpdated(uint256 indexed claimId, ClaimStatus status);

    function register(
        uint8 _designation,
        string memory _name,
        string memory _email,
        uint256 _age
    ) public {
        require(!users[msg.sender].exists, "Wallet already registered");
        require(
            _designation >= 1 && _designation <= 3,
            "Invalid designation"
        );
        require(bytes(_name).length > 0, "Name required");
        require(bytes(_email).length > 0, "Email required");
        require(
            emailToAddress[_email] == address(0),
            "Email already registered"
        );

        Designation role = Designation(_designation);
        users[msg.sender] = User({
            wallet: msg.sender,
            designation: role,
            name: _name,
            email: _email,
            age: _age,
            exists: true
        });
        emailToAddress[_email] = msg.sender;

        if (role == Designation.Doctor) {
            doctorAddresses.push(msg.sender);
        } else if (role == Designation.InsuranceProvider) {
            insurerAddresses.push(msg.sender);
        }

        emit UserRegistered(msg.sender, role, _name, _email);
    }

    function grantAccessByEmail(string memory _doctorEmail) public {
        require(
            users[msg.sender].designation == Designation.Patient,
            "Only patients can grant access"
        );
        address doc = emailToAddress[_doctorEmail];
        require(doc != address(0), "Doctor email not found");
        require(
            users[doc].designation == Designation.Doctor,
            "Address is not a doctor"
        );
        require(!doctorAccess[msg.sender][doc], "Access already granted");

        doctorAccess[msg.sender][doc] = true;

        bool alreadyInPatientDocs = false;
        address[] storage pDocs = patientDoctors[msg.sender];
        for (uint256 i = 0; i < pDocs.length; i++) {
            if (pDocs[i] == doc) {
                alreadyInPatientDocs = true;
                break;
            }
        }
        if (!alreadyInPatientDocs) {
            pDocs.push(doc);
        }

        bool alreadyListed = false;
        address[] storage patients = doctorPatients[doc];
        for (uint256 i = 0; i < patients.length; i++) {
            if (patients[i] == msg.sender) {
                alreadyListed = true;
                break;
            }
        }
        if (!alreadyListed) {
            patients.push(msg.sender);
        }

        emit AccessGranted(msg.sender, doc);
    }

    function revokeAccess(address _doctor) public {
        require(
            users[msg.sender].designation == Designation.Patient,
            "Only patients can revoke access"
        );
        require(doctorAccess[msg.sender][_doctor], "Access not active");
        doctorAccess[msg.sender][_doctor] = false;
        emit AccessRevoked(msg.sender, _doctor);
    }

    function addDiagnosis(
        address _patient,
        string memory _disease,
        string memory _treatment,
        uint256 _charges,
        string memory _ipfsCid
    ) public {
        require(
            users[msg.sender].designation == Designation.Doctor,
            "Only doctors can diagnose"
        );
        require(
            doctorAccess[_patient][msg.sender],
            "Doctor does not have access to this patient"
        );
        require(bytes(_disease).length > 0, "Disease required");
        require(bytes(_treatment).length > 0, "Treatment required");

        uint256 recId = patientRecords[_patient].length;
        patientRecords[_patient].push(
            MedicalRecord({
                id: recId,
                doctor: msg.sender,
                doctorEmail: users[msg.sender].email,
                disease: _disease,
                treatment: _treatment,
                charges: _charges,
                ipfsCid: _ipfsCid,
                timestamp: block.timestamp
            })
        );

        if (_charges > 0) {
            uint256 txId = transactions.length;
            transactions.push(
                BillingTx({
                    id: txId,
                    patient: _patient,
                    patientEmail: users[_patient].email,
                    doctor: msg.sender,
                    doctorEmail: users[msg.sender].email,
                    amount: _charges,
                    status: TxStatus.Pending
                })
            );
            userTxIds[_patient].push(txId);
            userTxIds[msg.sender].push(txId);

            PatientPolicy storage pPol = patientPolicies[_patient];
            if (pPol.active && pPol.remainingCover >= _charges) {
                uint256 claimId = claims.length;
                claims.push(
                    Claim({
                        id: claimId,
                        patient: _patient,
                        patientEmail: users[_patient].email,
                        doctor: msg.sender,
                        doctorEmail: users[msg.sender].email,
                        policyId: pPol.policyId,
                        policyName: pPol.policyName,
                        amount: _charges,
                        txId: txId,
                        status: ClaimStatus.Pending
                    })
                );
                insurerClaimIds[pPol.insurer].push(claimId);
            }
        }

        emit DiagnosisAdded(_patient, msg.sender, _charges, _ipfsCid);
    }

    function createPolicy(
        string memory _name,
        uint256 _coverValue,
        uint256 _yearlyPremium,
        uint256 _periodYears
    ) public {
        require(
            users[msg.sender].designation == Designation.InsuranceProvider,
            "Only insurance providers can create policies"
        );
        require(bytes(_name).length > 0, "Policy name required");
        require(_coverValue > 0, "Cover value must be > 0");

        uint256 policyId = policies.length;
        policies.push(
            Policy({
                id: policyId,
                insurer: msg.sender,
                insurerName: users[msg.sender].name,
                insurerEmail: users[msg.sender].email,
                name: _name,
                coverValue: _coverValue,
                yearlyPremium: _yearlyPremium,
                periodYears: _periodYears
            })
        );

        emit PolicyCreated(policyId, msg.sender, _name);
    }

    function buyPolicy(uint256 _policyId) public payable {
        require(
            users[msg.sender].designation == Designation.Patient,
            "Only patients can buy policies"
        );
        require(_policyId < policies.length, "Policy does not exist");
        Policy memory pol = policies[_policyId];
        uint256 requiredWei = pol.yearlyPremium * WEI_PER_INR;
        require(msg.value >= requiredWei, "Insufficient premium payment");

        (bool sent, ) = payable(pol.insurer).call{value: msg.value}("");
        require(sent, "Premium transfer failed");

        patientPolicies[msg.sender] = PatientPolicy({
            policyId: pol.id,
            insurer: pol.insurer,
            insurerName: pol.insurerName,
            insurerEmail: pol.insurerEmail,
            policyName: pol.name,
            periodYears: pol.periodYears,
            remainingCover: pol.coverValue,
            yearlyPremium: pol.yearlyPremium,
            active: true
        });

        if (!isInsurerCustomer[pol.insurer][msg.sender]) {
            isInsurerCustomer[pol.insurer][msg.sender] = true;
            insurerCustomers[pol.insurer].push(msg.sender);
        }

        emit PolicyPurchased(msg.sender, _policyId, pol.insurer);
    }

    function payBill(uint256 _txId) public payable {
        require(_txId < transactions.length, "Transaction does not exist");
        BillingTx storage btx = transactions[_txId];
        require(btx.patient == msg.sender, "Only patient can pay this bill");
        require(btx.status == TxStatus.Pending, "Already settled");

        uint256 requiredWei = btx.amount * WEI_PER_INR;
        require(msg.value >= requiredWei, "Insufficient ETH sent");

        (bool sent, ) = payable(btx.doctor).call{value: msg.value}("");
        require(sent, "Payment transfer failed");

        btx.status = TxStatus.Settled;
        emit BillPaid(_txId, msg.sender, btx.amount);
    }

    function approveClaim(uint256 _claimId) public payable {
        require(_claimId < claims.length, "Claim does not exist");
        Claim storage cl = claims[_claimId];
        require(
            patientPolicies[cl.patient].insurer == msg.sender,
            "Only policy insurer can approve"
        );
        require(cl.status == ClaimStatus.Pending, "Claim already processed");

        PatientPolicy storage pPol = patientPolicies[cl.patient];
        require(pPol.remainingCover >= cl.amount, "Insufficient remaining cover");

        pPol.remainingCover -= cl.amount;
        cl.status = ClaimStatus.Approved;

        BillingTx storage btx = transactions[cl.txId];
        if (btx.status == TxStatus.Pending) {
            btx.status = TxStatus.Settled;
        }

        if (msg.value > 0) {
            (bool sent, ) = payable(cl.doctor).call{value: msg.value}("");
            require(sent, "Claim payout failed");
        }

        emit ClaimUpdated(_claimId, ClaimStatus.Approved);
    }

    function rejectClaim(uint256 _claimId) public {
        require(_claimId < claims.length, "Claim does not exist");
        Claim storage cl = claims[_claimId];
        require(
            patientPolicies[cl.patient].insurer == msg.sender,
            "Only policy insurer can reject"
        );
        require(cl.status == ClaimStatus.Pending, "Claim already processed");

        cl.status = ClaimStatus.Rejected;
        emit ClaimUpdated(_claimId, ClaimStatus.Rejected);
    }

    // View helpers
    function getPatientDoctors(
        address _patient
    ) public view returns (User[] memory) {
        address[] memory docs = patientDoctors[_patient];
        uint256 count = 0;
        for (uint256 i = 0; i < docs.length; i++) {
            if (doctorAccess[_patient][docs[i]]) count++;
        }
        User[] memory result = new User[](count);
        uint256 idx = 0;
        for (uint256 i = 0; i < docs.length; i++) {
            if (doctorAccess[_patient][docs[i]]) {
                result[idx] = users[docs[i]];
                idx++;
            }
        }
        return result;
    }

    function getDoctorPatients(
        address _doctor
    ) public view returns (User[] memory) {
        address[] memory pats = doctorPatients[_doctor];
        uint256 count = 0;
        for (uint256 i = 0; i < pats.length; i++) {
            if (doctorAccess[pats[i]][_doctor]) count++;
        }
        User[] memory result = new User[](count);
        uint256 idx = 0;
        for (uint256 i = 0; i < pats.length; i++) {
            if (doctorAccess[pats[i]][_doctor]) {
                result[idx] = users[pats[i]];
                idx++;
            }
        }
        return result;
    }

    function getPatientRecords(
        address _patient
    ) public view returns (MedicalRecord[] memory) {
        return patientRecords[_patient];
    }

    function getAllDoctors() public view returns (User[] memory) {
        User[] memory result = new User[](doctorAddresses.length);
        for (uint256 i = 0; i < doctorAddresses.length; i++) {
            result[i] = users[doctorAddresses[i]];
        }
        return result;
    }

    function getAllInsurers() public view returns (User[] memory) {
        User[] memory result = new User[](insurerAddresses.length);
        for (uint256 i = 0; i < insurerAddresses.length; i++) {
            result[i] = users[insurerAddresses[i]];
        }
        return result;
    }

    function getPoliciesByInsurer(
        address _insurer
    ) public view returns (Policy[] memory) {
        uint256 count = 0;
        for (uint256 i = 0; i < policies.length; i++) {
            if (policies[i].insurer == _insurer) count++;
        }
        Policy[] memory result = new Policy[](count);
        uint256 idx = 0;
        for (uint256 i = 0; i < policies.length; i++) {
            if (policies[i].insurer == _insurer) {
                result[idx] = policies[i];
                idx++;
            }
        }
        return result;
    }

    function getUserTransactions(
        address _user
    ) public view returns (BillingTx[] memory) {
        uint256[] memory ids = userTxIds[_user];
        BillingTx[] memory result = new BillingTx[](ids.length);
        for (uint256 i = 0; i < ids.length; i++) {
            result[i] = transactions[ids[i]];
        }
        return result;
    }

    function getInsurerCustomers(
        address _insurer
    ) public view returns (User[] memory) {
        address[] memory custs = insurerCustomers[_insurer];
        User[] memory result = new User[](custs.length);
        for (uint256 i = 0; i < custs.length; i++) {
            result[i] = users[custs[i]];
        }
        return result;
    }

    function getInsurerClaims(
        address _insurer
    ) public view returns (Claim[] memory) {
        uint256[] memory ids = insurerClaimIds[_insurer];
        Claim[] memory result = new Claim[](ids.length);
        for (uint256 i = 0; i < ids.length; i++) {
            result[i] = claims[ids[i]];
        }
        return result;
    }
}
