import LoanSubpageLayout from "../../components/loans/LoanSubpageLayout";

function PersonalLoan() {
  const details = [
    {
      label: "personalLoanPurpose",
      value: ["personalLoanPurposeValue"],
    },
    {
      label: "personalLoanLimit",
      value: ["personalLoanLimitValue"],
    },
    {
      label: "personalLoanInterestRate",
      value: ["personalLoanInterestRateValue"],
    },
    {
      label: "personalLoanRepayment",
      value: ["personalLoanRepaymentValue"],
    },
    {
      label: "personalLoanDocuments",
      value: ["personalLoanDocument1", "personalLoanDocument2", "personalLoanDocument3", "personalLoanDocument4"],
    },
  ];

  return (
    <LoanSubpageLayout
      titleKey="personalLoan"
      image="/images/loans/personal_loan.png"
      imageAlt="Personal Loan illustration"
      details={details}
    />
  );
}

export default PersonalLoan;
