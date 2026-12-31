import pkg from "hardhat";
const { ethers } = pkg;

async function main() {
  const ArogyaSutra = await ethers.getContractFactory("ArogyaSutra");
  const arogyaSutra = await ArogyaSutra.deploy();

  await arogyaSutra.waitForDeployment();

  console.log(`ArogyaSutra deployed to: ${await arogyaSutra.getAddress()}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
