import { frwcAddresses } from "@/config/addresses";
import {
  localCharacterCollection,
  localCharacterContract,
} from "./local-character-contract";

it("maps local character contracts in any letter case", () => {
  expect(localCharacterCollection(frwcAddresses.wizards)).toBe("wizards");
  expect(localCharacterCollection(frwcAddresses.warriors.toLowerCase())).toBe(
    "warriors",
  );
  expect(localCharacterCollection(frwcAddresses.souls)).toBe("souls");
  expect(localCharacterCollection(frwcAddresses.beasts)).toBeNull();
});

it("maps a poster collection back to its character contract", () => {
  expect(localCharacterContract("wizards")).toBe(frwcAddresses.wizards);
  expect(localCharacterContract("warriors")).toBe(frwcAddresses.warriors);
  expect(localCharacterContract("souls")).toBe(frwcAddresses.souls);
});
