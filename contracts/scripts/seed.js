import pkg from "hardhat";
const { ethers } = pkg;

const DEFAULT_CONTRACT_ADDRESS = "0x5FbDB2315678afecb367f032d93F642f64180aa3";

const FIRST_NAMES = [
  "Aarav", "Priya", "Rohan", "Ananya", "Vikram",
  "Sneha", "Arjun", "Meera", "Kabir", "Tasnim",
  "Siddharth", "Ishita", "Aditya", "Kavya", "Nikhil",
  "Diya", "Rahul", "Neha", "Karan", "Pooja",
  "Dev", "Riya", "Varun", "Shreya", "Pranav",
  "Aditi", "Manish", "Tanvi", "Surya", "Nandini",
  "Gaurav", "Simran", "Harsh", "Sana", "Vivek",
  "Aisha", "Rajesh", "Swati", "Deepak", "Megha",
];

const LAST_NAMES = [
  "Sharma", "Nair", "Chatterjee", "Sen", "Malhotra",
  "Kulkarni", "Reddy", "Krishnan", "Verma", "Rahman",
  "Patel", "Das", "Gupta", "Mehta", "Bose",
  "Iyer", "Kapoor", "Joshi", "Banerjee", "Desai",
];

const INSURER_COMPANIES = [
  "Star Health Insurance",
  "HDFC Ergo Health",
  "ICICI Lombard Care",
  "Niva Bupa Health",
  "Care Health Insurance",
  "Bajaj Allianz Health",
  "Tata AIG MediCare",
  "Aditya Birla Health",
  "Reliance Health Shield",
  "SBI General Health",
  "ManipalCigna ProHealth",
  "Apollo Munich Optima",
  "Kotak Mahindra Health",
  "Cholamandalam MS Health",
  "New India Assurance",
  "Oriental Health Guard",
  "United India MediCare",
  "National Insurance Care",
  "Future Generali Health",
  "IFFCO Tokio Health",
  "Royal Sundaram Lifeline",
  "Digit Health Plus",
  "Acko Platinum Health",
  "GoDigit Care Shield",
  "Navi Health Protect",
];

const REGIONS = ["North", "South", "East", "West", "Central"];

const POLICY_TIERS = [
  { suffix: "Essential Care", cover: 300000, premium: 4500, years: 1 },
  { suffix: "Family Shield", cover: 750000, premium: 11000, years: 3 },
  { suffix: "Platinum Protect", cover: 1500000, premium: 22000, years: 5 },
];

async function safeRegister(medichain, signer, designation, name, email, age) {
  const existing = await medichain.users(signer.address);
  if (existing.exists) {
    return false;
  }
  const tx = await medichain.connect(signer).register(designation, name, email, age);
  await tx.wait();
  return true;
}

async function main() {
  const contractAddress =
    process.env.CONTRACT_ADDRESS || DEFAULT_CONTRACT_ADDRESS;

  const signers = await ethers.getSigners();
  if (signers.length < 300) {
    throw new Error(
      `Only ${signers.length} accounts found. Restart 'npx hardhat node' so hardhat.config.js (count: 300) takes effect.`
    );
  }

  const ArogyaSutra = await ethers.getContractFactory("ArogyaSutra");
  const arogyaSutra = ArogyaSutra.attach(contractAddress);

  console.log(`Seeding ArogyaSutra at ${contractAddress}...`);
  console.log(
    `Note: Accounts #0 - #49 (50 wallets) are left untouched for manual testing.\n`
  );

  let patientCount = 0;
  let doctorCount = 0;
  let insurerCount = 0;
  let policyCount = 0;

  // 1. Seed 100 Patients (Accounts #50 to #149)
  for (let i = 50; i <= 149; i++) {
    const idx = i - 49;
    const first = FIRST_NAMES[(idx - 1) % FIRST_NAMES.length];
    const last = LAST_NAMES[(idx * 3) % LAST_NAMES.length];
    const name = `${first} ${last}`;
    const email = `patient${idx}.${first.toLowerCase()}@arogyasutra.com`;
    const age = 18 + (idx % 50);
    if (await safeRegister(arogyaSutra, signers[i], 1, name, email, age)) {
      patientCount++;
    }
  }

  // 2. Seed 100 Doctors (Accounts #150 to #249)
  const sampleDoctors = [];
  for (let i = 150; i <= 249; i++) {
    const idx = i - 149;
    const first = FIRST_NAMES[(idx + 7) % FIRST_NAMES.length];
    const last = LAST_NAMES[(idx * 5) % LAST_NAMES.length];
    const name = `Dr. ${first} ${last}`;
    const email = `dr.${first.toLowerCase()}${idx}@arogyasutra.com`;
    const age = 28 + (idx % 35);
    if (await safeRegister(arogyaSutra, signers[i], 2, name, email, age)) {
      doctorCount++;
    }
    if (sampleDoctors.length < 10) {
      sampleDoctors.push({ account: `#${i}`, name, email, address: signers[i].address });
    }
  }

  // 3. Seed 50 Insurance Providers (Accounts #250 to #299) + 2 Policies each (100 total)
  const sampleInsurers = [];
  for (let i = 250; i <= 299; i++) {
    const idx = i - 250;
    const baseCompany = INSURER_COMPANIES[idx % INSURER_COMPANIES.length];
    const company =
      idx < INSURER_COMPANIES.length
        ? baseCompany
        : `${baseCompany} (${REGIONS[idx % REGIONS.length]})`;
    const slug = baseCompany.toLowerCase().replace(/[^a-z0-9]+/g, ".");
    const email = `claims.${slug}${idx + 1}@arogyasutra.com`;
    const age = 10 + (idx % 25);

    const registered = await safeRegister(arogyaSutra, signers[i], 3, company, email, age);
    if (registered) {
      insurerCount++;
      for (let t = 0; t < 2; t++) {
        const tier = POLICY_TIERS[(idx + t) % POLICY_TIERS.length];
        const policyName = `${baseCompany.split(" ")[0]} ${tier.suffix}`;
        const tx = await arogyaSutra
          .connect(signers[i])
          .createPolicy(policyName, tier.cover, tier.premium, tier.years);
        await tx.wait();
        policyCount++;
      }
    }
    if (sampleInsurers.length < 10) {
      sampleInsurers.push({ account: `#${i}`, company, email, address: signers[i].address });
    }
  }

  console.log("Seed complete!");
  console.log(`- Free for manual testing: Accounts #0 - #49 (50 accounts)`);
  console.log(`- Patients registered:     ${patientCount} (Accounts #50 - #149)`);
  console.log(`- Doctors registered:      ${doctorCount} (Accounts #150 - #249)`);
  console.log(`- Insurers registered:     ${insurerCount} (Accounts #250 - #299)`);
  console.log(`- Policies created:        ${policyCount}\n`);

  console.log("Sample Doctor Emails (use in Patient Dashboard -> Share Medical Record):");
  console.table(sampleDoctors);

  console.log("Sample Insurance Providers:");
  console.table(sampleInsurers);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
