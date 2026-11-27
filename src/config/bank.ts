// Bank details the customer transfers to. These are PLACEHOLDERS until the seller
// confirms her account. Keeping them here (not hard-coded in a page) means she can
// change them later without touching the checkout code.
export const BANK_DETAILS = {
  bankName: "Placeholder Bank",
  accountName: "Placeholder Account Name",
  accountNumber: "0000000000",
};

// True once real details are in. Until then the order page tells customers not to
// transfer yet, instead of showing these stand-in values.
export const BANK_DETAILS_READY =
  !/placeholder/i.test(BANK_DETAILS.bankName + BANK_DETAILS.accountName) && !/^0+$/.test(BANK_DETAILS.accountNumber);
