import LoanSubpageLayout from "../../components/loans/LoanSubpageLayout";

function EducationLoan() {
  const details = [
    {
      label: "educationLoanPurpose",
      value: ["educationLoanPurposeValue"],
    },
    {
      label: "educationLoanEligibility",
      value: ["educationLoanEligibilityValue"],
    },
    {
      label: "educationLoanMargin",
      value: [
        "educationLoanMarginMaximum",
        "educationLoanMarginIndia",
        "educationLoanMarginAbroad",
      ],
    },
    {
      label: "educationLoanInterestRates",
      value: ["educationLoanInterestRatesValue"],
    },
    {
      label: "educationLoanDocuments",
      value: ["educationLoanDocument1", "educationLoanDocument2", "educationLoanDocument3", "educationLoanDocument4", "educationLoanDocument5", "educationLoanDocument6"],
    },
  ];

  return (
    <LoanSubpageLayout
      titleKey="educationLoan"
      image="/images/loans/education_loan.png"
      imageAlt="Education Loan illustration"
      details={details}
    />
  );
}

export default EducationLoan;
