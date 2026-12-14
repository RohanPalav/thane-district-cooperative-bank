// Built-in home page wording and leadership, used until a managed version is published.
import { Landmark, Network, Building2, Sprout, Tractor, Wrench, Milk, BadgePercent } from "lucide-react";
import chairmanImage from "../assets/homepage/leadership/chairman.jpeg";
import viceChairmanImage from "../assets/homepage/leadership/vice-chairman.jpeg";
import ceoImage from "../assets/homepage/leadership/ceo.jpeg";

export const welcomeContent = {
  en: {
    eyebrow: "THANE DISTRICT CENTRAL CO-OPERATIVE BANK",
    heading: "Welcome",
    introduction:
      "The Thane District Central Co-operative Bank Ltd. is registered under the Maharashtra Co-operative Societies Act, 1960. The main objectives of the Bank are as follows:",

    objectivesHeading: "Objectives of the Bank",
    objectivesDescription:
      "Guided by our commitment to cooperative banking, agricultural development and the financial well-being of our community.",

    objectives: [
      {
        title: "Co-operative Movement",
        description:
          "The Bank is a leader in the cooperative movement in the Thane district. It was established to guide and support cooperative movements in the district and fulfil their financial needs.",
        icon: Landmark,
      },
      {
        title: "Rural Financial Structure",
        description:
          "To act as the middle tier of the three-tier rural financial architecture in the State of Maharashtra.",
        icon: Network,
      },
      {
        title: "PACS Financing",
        description:
          "To finance Primary Agricultural Credit Societies (PACS) in the Thane district and generally carry on banking business.",
        icon: Building2,
      },
      {
        title: "Agricultural & Rural Loans",
        description:
          "To advance loans to farmers for crop cultivation, marketing activities of agricultural and fisheries societies, and the activities of labourers, rural artisans and others engaged in agriculture in the Thane district.",
        icon: Sprout,
      },
      {
        title: "Short-term Agricultural Finance",
        description:
          "Agricultural banking is the main objective of our Bank. Short-term finance is provided to farmer members of Primary Agricultural Credit Societies for seasonal agricultural operations through these societies, against the security of land.",
        icon: Tractor,
      },
      {
        title: "Medium-term Agricultural Loans",
        description:
          "Medium-term loans are also made available to agriculturists through the societies for the purchase of motor pump sets, construction of pump houses, repair and deepening of old wells, installation of pipelines, purchase of bullocks and bullock carts, agricultural implements, power tillers and tractors, and construction of gobar gas plants.",
        icon: Wrench,
      },
      {
        title: "Allied Agricultural Activities",
        description:
          "Finance is also provided to farmers through the societies for the purchase of milch cattle, rearing of goats and running of poultry farms, with a view to providing them with supplementary sources of income to support their agricultural activities.",
        icon: Milk,
      },
      {
        title: "Interest Reimbursement on Crop Loans",
        description:
          "For crop loans, the Bank provides interest-free loans to farmers who repay their outstanding crop loans before 31st March every year (reimbursement of interest).",
        icon: BadgePercent,
      },
    ],

    getInTouch: "Get in Touch",
    formTitle: "Get in Touch",
    formDescription:
      "Leave your details below and our team will contact you.",
    nameLabel: "Your Name",
    namePlaceholder: "Enter your full name",
    mobileLabel: "Mobile Number",
    mobilePlaceholder: "Enter your 10-digit mobile number",
    messageLabel: "Your Message (optional)",
    messagePlaceholder: "Type your message or enquiry",
    submit: "Submit",
    successTitle: "Our team will get back to you",
    successDescription:
      "Thank you for your interest. Your request has been received.",
    close: "Close",
  },

  mr: {
    eyebrow: "ठाणे जिल्हा मध्यवर्ती सहकारी बँक",
    heading: "स्वागत",
    introduction:
      "ठाणे जिल्हा मध्यवर्ती सहकारी बँक लिमिटेड ही महाराष्ट्र सहकारी संस्था अधिनियम, १९६० अंतर्गत नोंदणीकृत आहे. बँकेची प्रमुख उद्दिष्टे पुढीलप्रमाणे आहेत:",

    objectivesHeading: "बँकेची प्रमुख उद्दिष्टे",
    objectivesDescription:
      "सहकारी बँकिंग, कृषी विकास आणि समाजाच्या आर्थिक कल्याणासाठी आमची बांधिलकी.",

    objectives: [
      {
        title: "सहकारी चळवळ",
        description:
          "ठाणे जिल्ह्यातील सहकारी चळवळीमध्ये बँक अग्रगण्य भूमिका बजावत आहे. जिल्ह्यातील सहकारी चळवळींना मार्गदर्शन व सहकार्य करणे आणि त्यांच्या आर्थिक गरजा पूर्ण करणे या उद्देशाने बँकेची स्थापना करण्यात आली आहे.",
        icon: Landmark,
      },
      {
        title: "ग्रामीण वित्तीय व्यवस्था",
        description:
          "महाराष्ट्र राज्यातील त्रिस्तरीय ग्रामीण वित्तीय व्यवस्थेमध्ये मधला स्तर म्हणून कार्य करणे.",
        icon: Network,
      },
      {
        title: "प्राथमिक कृषी पतसंस्थांना वित्तपुरवठा",
        description:
          "ठाणे जिल्ह्यातील प्राथमिक कृषी पतसंस्थांना (PACS) वित्तपुरवठा करणे आणि सर्वसाधारणपणे बँकिंग व्यवसाय करणे.",
        icon: Building2,
      },
      {
        title: "कृषी व ग्रामीण कर्जपुरवठा",
        description:
          "ठाणे जिल्ह्यातील शेतकऱ्यांना पीक लागवड, कृषी व मत्स्यव्यवसाय सहकारी संस्थांच्या विपणनविषयक कामकाजासाठी तसेच मजूर, ग्रामीण कारागीर आणि कृषी क्षेत्राशी संबंधित इतर व्यक्तींच्या उपक्रमांसाठी कर्ज उपलब्ध करून देणे.",
        icon: Sprout,
      },
      {
        title: "अल्पमुदतीचा कृषी वित्तपुरवठा",
        description:
          "कृषी बँकिंग हे आमच्या बँकेचे प्रमुख उद्दिष्ट आहे. प्राथमिक कृषी पतसंस्थांच्या सभासद शेतकऱ्यांना हंगामी कृषी कामकाजासाठी या संस्थांमार्फत जमिनीच्या तारणावर अल्पमुदतीचा वित्तपुरवठा केला जातो.",
        icon: Tractor,
      },
      {
        title: "मध्यम मुदतीचे कृषी कर्ज",
        description:
          "शेतकऱ्यांना संस्थांमार्फत मध्यम मुदतीचे कर्जही उपलब्ध करून दिले जाते. या कर्जाचा उपयोग मोटार पंप संच खरेदी, पंप हाऊस बांधकाम, जुन्या विहिरींची दुरुस्ती व खोलीकरण, पाइपलाइन बसविणे, बैल व बैलगाड्या खरेदी, कृषी अवजारे, पॉवर टिलर व ट्रॅक्टर खरेदी तसेच गोबर गॅस संयंत्र उभारण्यासाठी केला जातो.",
        icon: Wrench,
      },
      {
        title: "पूरक कृषी व्यवसाय",
        description:
          "शेतकऱ्यांना पूरक उत्पन्नाची साधने उपलब्ध व्हावीत आणि त्यांच्या कृषी उपक्रमांना आधार मिळावा या उद्देशाने संस्थांमार्फत दुभती जनावरे खरेदी, शेळीपालन आणि कुक्कुटपालन व्यवसायासाठीही वित्तपुरवठा केला जातो.",
        icon: Milk,
      },
      {
        title: "पीक कर्जावरील व्याज परतावा",
        description:
          "पीक कर्जाच्या बाबतीत, दरवर्षी ३१ मार्चपूर्वी थकीत पीक कर्जाची परतफेड करणाऱ्या शेतकऱ्यांना बँकेकडून व्याजमुक्त कर्जाचा लाभ दिला जातो (व्याज परतावा).",
        icon: BadgePercent,
      },
    ],

    getInTouch: "संपर्क साधा",
    formTitle: "संपर्क साधा",
    formDescription:
      "कृपया खाली आपली माहिती भरा, आमची टीम आपल्याशी संपर्क साधेल.",
    nameLabel: "आपले नाव",
    namePlaceholder: "आपले पूर्ण नाव लिहा",
    mobileLabel: "मोबाईल क्रमांक",
    mobilePlaceholder: "१० अंकी मोबाईल क्रमांक लिहा",
    messageLabel: "आपला संदेश (ऐच्छिक)",
    messagePlaceholder: "आपला संदेश किंवा चौकशी लिहा",
    submit: "सबमिट करा",
    successTitle: "आमची टीम आपल्याशी संपर्क साधेल",
    successDescription:
      "आपल्या प्रतिसादाबद्दल धन्यवाद. आपली विनंती आम्हाला मिळाली आहे.",
    close: "बंद करा",
  },
};

export const leadershipContent = {
  en: {
    eyebrow: "BOARD & MANAGEMENT",
    heading: "Our Leadership",
    description:
      "Our people are integral to the success of the Bank. Our leadership brings together experience, dedication and a shared commitment to serving our community.",
    officials: [
      {
        name: "Mr. Arun Balu Patil",
        designation: "Chairman",
        image: chairmanImage,
      },
      {
        name: "Mrs. Bhagyashree Nilesh Bhoir",
        designation: "Vice Chairman",
        image: viceChairmanImage,
      },
      {
        name: "Shrikant Patare",
        designation: "Chief Executive Officer",
        image: ceoImage,
      },
    ],
  },

  mr: {
    eyebrow: "संचालक मंडळ आणि व्यवस्थापन",
    heading: "आमचे नेतृत्व",
    description:
      "बँकेच्या यशामध्ये आमच्या नेतृत्वाची महत्त्वपूर्ण भूमिका आहे. अनुभव, समर्पण आणि समाजसेवेची बांधिलकी या मूल्यांच्या आधारावर आमचे नेतृत्व कार्यरत आहे.",
    officials: [
      {
        name: "Mr. Arun Balu Patil",
        designation: "अध्यक्ष",
        image: chairmanImage,
      },
      {
        name: "Mrs. Bhagyashree Nilesh Bhoir",
        designation: "उपाध्यक्ष",
        image: viceChairmanImage,
      },
      {
        name: "Shrikant Patare",
        designation: "मुख्य कार्यकारी अधिकारी",
        image: ceoImage,
      },
    ],
  },
};
