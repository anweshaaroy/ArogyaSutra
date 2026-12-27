import { expect } from "chai";
import hre from "hardhat";

const { ethers } = hre;

describe("MediChain", function () {
  const SAMPLE_HASH = ethers.keccak256(ethers.toUtf8Bytes("sample-medical-pdf"));

  async function deployFixture() {
    const [admin, patient, doctor, stranger] = await ethers.getSigners();
    const MediChain = await ethers.getContractFactory("MediChain");
    const medichain = await MediChain.deploy();
    await medichain.waitForDeployment();
    return { medichain, admin, patient, doctor, stranger };
  }

  it("sets deployer as admin and verifies/revokes doctors with profiles", async function () {
    const { medichain, admin, doctor, stranger } = await deployFixture();
    expect(await medichain.admin()).to.equal(admin.address);

    await expect(
      medichain
        .connect(stranger)
        .verifyDoctor(doctor.address, "Dr. Sen", "Cardiology"),
    ).to.be.revertedWith("Only admin can call this function");

    await expect(
      medichain
        .connect(admin)
        .verifyDoctor(doctor.address, "Dr. A. Sen", "Cardiology"),
    )
      .to.emit(medichain, "DoctorVerified")
      .withArgs(doctor.address, "Dr. A. Sen", "Cardiology");

    expect(await medichain.verifiedDoctors(doctor.address)).to.equal(true);
    const profile = await medichain.doctorProfiles(doctor.address);
    expect(profile.name).to.equal("Dr. A. Sen");
    expect(profile.specialty).to.equal("Cardiology");
    expect(profile.isVerified).to.equal(true);

    await expect(medichain.connect(admin).revokeDoctor(doctor.address))
      .to.emit(medichain, "DoctorRevoked")
      .withArgs(doctor.address);
    expect(await medichain.verifiedDoctors(doctor.address)).to.equal(false);
  });

  it("registers public key and encrypted private key backup on-chain", async function () {
    const { medichain, doctor } = await deployFixture();

    await expect(
      medichain.connect(doctor).registerEncryptionKeys("", "encPriv"),
    ).to.be.revertedWith("Public key cannot be empty");

    await expect(
      medichain.connect(doctor).registerEncryptionKeys("pubKeyJson", ""),
    ).to.be.revertedWith("Encrypted private key cannot be empty");

    const samplePubKey = '{"kty":"RSA","n":"abc","e":"AQAB"}';
    const sampleEncPriv = "aesGcmEncryptedPrivateKeyBase64==";
    await expect(
      medichain
        .connect(doctor)
        .registerEncryptionKeys(samplePubKey, sampleEncPriv),
    )
      .to.emit(medichain, "EncryptionKeysRegistered")
      .withArgs(doctor.address);

    expect(await medichain.encryptionPublicKeys(doctor.address)).to.equal(
      samplePubKey,
    );
    expect(await medichain.encryptedPrivateKeys(doctor.address)).to.equal(
      sampleEncPriv,
    );
  });

  it("uploads records with SHA-256 hash and enforces access control", async function () {
    const { medichain, admin, patient, doctor, stranger } =
      await deployFixture();

    await medichain
      .connect(admin)
      .verifyDoctor(doctor.address, "Dr. A. Sen", "Cardiology");

    await expect(
      medichain
        .connect(patient)
        .uploadRecord(
          "QmTestCid123",
          "blood_test.pdf",
          "Lab Report",
          ethers.ZeroHash,
          "wrappedOwnerAesKey==",
        ),
    ).to.be.revertedWith("File hash cannot be empty");

    await expect(
      medichain
        .connect(patient)
        .uploadRecord(
          "QmTestCid123",
          "blood_test.pdf",
          "Lab Report",
          SAMPLE_HASH,
          "wrappedOwnerAesKey==",
        ),
    )
      .to.emit(medichain, "RecordUploaded")
      .withArgs(0, patient.address, patient.address, "Lab Report");

    expect(await medichain.getRecordsCount()).to.equal(1n);
    const record = await medichain.records(0);
    expect(record.fileName).to.equal("blood_test.pdf");
    expect(record.fileHash).to.equal(SAMPLE_HASH);
    expect(record.patient).to.equal(patient.address);
    expect(record.isOwnerKeyRsa).to.equal(false);

    await expect(
      medichain
        .connect(stranger)
        .grantAccess(0, doctor.address, 0, "wrappedDoctorKey=="),
    ).to.be.revertedWith("Only patient owner can grant access");

    await expect(medichain.connect(stranger).getRecord(0)).to.be.revertedWith(
      "Not authorized or access expired",
    );
  });

  it("supports two-way doctor-to-patient prescription upload", async function () {
    const { medichain, admin, patient, doctor, stranger } =
      await deployFixture();

    await medichain
      .connect(admin)
      .verifyDoctor(doctor.address, "Dr. A. Sen", "Cardiology");

    // Fails if patient has not registered encrypted inbox
    await expect(
      medichain
        .connect(doctor)
        .uploadRecordForPatient(
          patient.address,
          "QmRxCid",
          "rx.pdf",
          "Prescription",
          SAMPLE_HASH,
          "patientRsaKey==",
          "doctorRsaKey==",
        ),
    ).to.be.revertedWith("Patient has not enabled encrypted inbox");

    // Patient registers RSA keys
    await medichain
      .connect(patient)
      .registerEncryptionKeys("patientPubJwk", "patientEncPriv");

    // Unverified stranger cannot issue records
    await expect(
      medichain
        .connect(stranger)
        .uploadRecordForPatient(
          patient.address,
          "QmRxCid",
          "rx.pdf",
          "Prescription",
          SAMPLE_HASH,
          "patientRsaKey==",
          "doctorRsaKey==",
        ),
    ).to.be.revertedWith("Only verified doctors can issue records");

    // Verified doctor issues prescription for patient
    await expect(
      medichain
        .connect(doctor)
        .uploadRecordForPatient(
          patient.address,
          "QmRxCid",
          "rx.pdf",
          "Prescription",
          SAMPLE_HASH,
          "patientRsaKey==",
          "doctorRsaKey==",
        ),
    )
      .to.emit(medichain, "RecordUploaded")
      .withArgs(0, patient.address, doctor.address, "Prescription");

    const myRecords = await medichain.connect(patient).getMyRecords();
    expect(myRecords).to.deep.equal([0n]);

    const record = await medichain.records(0);
    expect(record.patient).to.equal(patient.address);
    expect(record.uploadedBy).to.equal(doctor.address);
    expect(record.isOwnerKeyRsa).to.equal(true);
    expect(await medichain.hasAccess(0, doctor.address)).to.equal(true);

    // Patient can revoke issuing doctor's access
    await medichain.connect(patient).revokeAccess(0, doctor.address);
    expect(await medichain.hasAccess(0, doctor.address)).to.equal(false);
  });

  it("supports grantAccess, revokeAccess, audit logs, and time-bound expiry", async function () {
    const { medichain, admin, patient, doctor } = await deployFixture();

    await medichain
      .connect(admin)
      .verifyDoctor(doctor.address, "Dr. A. Sen", "Cardiology");

    await medichain
      .connect(patient)
      .uploadRecord(
        "QmTestCid123",
        "mri_scan.png",
        "X-Ray / MRI",
        SAMPLE_HASH,
        "wrappedOwnerKey==",
      );

    await medichain
      .connect(patient)
      .grantAccess(0, doctor.address, 3600, "rsaWrappedDoctorKey==");

    expect(await medichain.hasAccess(0, doctor.address)).to.equal(true);

    await expect(medichain.connect(doctor).getRecord(0))
      .to.emit(medichain, "RecordAccessed")
      .withArgs(0, doctor.address);
    expect(await medichain.getAccessLogsCount()).to.equal(1n);

    await expect(medichain.connect(patient).revokeAccess(0, doctor.address))
      .to.emit(medichain, "AccessRevoked")
      .withArgs(0, doctor.address);

    expect(await medichain.hasAccess(0, doctor.address)).to.equal(false);
    expect(await medichain.sharedEncryptedKeys(0, doctor.address)).to.equal("");

    await medichain
      .connect(patient)
      .grantAccess(0, doctor.address, 3600, "rsaWrappedDoctorKey2==");

    await ethers.provider.send("evm_increaseTime", [3601]);
    await ethers.provider.send("evm_mine", []);
    expect(await medichain.hasAccess(0, doctor.address)).to.equal(false);
  });
});
