// modals/salesOrderRules.js
// All Rules & Regulations text for the Sales Order Preview.

export const RULES_TITLE = {
  en: "Rules & Regulations",
  hi: "नियम एवं शर्तें",
};

// Existing rules - always shown
export const BASE_RULES = {
  en: [
    "All cash discount plans and other plans shall be valid as per the rules and conditions of the company.",
    "If any goods packet is received by the distributor, it will have to be reported to the company within three days of receipt of the goods, after which the complaint will not be valid.",
    "The freight fare for the goods will be paid by the company only for the price marked on the Bill-T.",
    "Transport fare will be paid by the company to the distributor only after the borrowing time of the bill is paid within 45 days.",
    "Company has full rights to do changes in the value of any product & schemes at any time.",
    "Distributor has to send the notice to the company within 7 days if any complaint regarding the product or anything, otherwise it will be discarded.",
    "Goods once sold will not be taken back.",
    "Interest @24% P.A. will be charged on late payment after 45 Days.",
    "Supercash bill payment is mandatory within 7 days from bill date! If bill is not paid within the time period, the bill automatically will be converted to regular price.",
  ],
  hi: [
    "सभी नकद छूट योजनाएं एवं अन्य योजनाएं कंपनी के नियमों एवं शर्तों के अनुसार ही मान्य होंगी।",
    "वितरक को माल का कोई भी पैकेट प्राप्त होने पर, माल प्राप्ति के तीन दिनों के भीतर कंपनी को सूचित करना होगा, इसके पश्चात शिकायत मान्य नहीं होगी।",
    "माल का परिवहन भाड़ा कंपनी द्वारा केवल बिल्टी (Bill-T) पर अंकित मूल्य के अनुसार ही दिया जाएगा।",
    "कंपनी द्वारा वितरक को परिवहन भाड़ा बिल का भुगतान 45 दिनों की उधारी अवधि के भीतर होने के पश्चात ही दिया जाएगा।",
    "कंपनी को किसी भी उत्पाद के मूल्य एवं योजनाओं में किसी भी समय परिवर्तन करने का पूर्ण अधिकार है।",
    "उत्पाद या अन्य किसी विषय में कोई शिकायत होने पर वितरक को 7 दिनों के भीतर कंपनी को सूचना भेजनी होगी, अन्यथा शिकायत निरस्त मानी जाएगी।",
    "एक बार बेचा गया माल वापस नहीं लिया जाएगा।",
    "45 दिनों के पश्चात विलंबित भुगतान पर 24% वार्षिक की दर से ब्याज लिया जाएगा।",
    "सुपरकैश बिल का भुगतान बिल दिनांक से 7 दिनों के भीतर करना अनिवार्य है! निर्धारित अवधि में भुगतान न होने पर बिल स्वतः नियमित मूल्य में परिवर्तित हो जाएगा।",
  ],
};

// New rules - shown only when the admin selects them
export const ADDITIONAL_RULES = {
  en: [
    "Transportation freight shall be borne by the Company only if payment is made within the prescribed credit limit.",
    "Regular discount shall be applicable only if payment is made within the prescribed credit limit. Once the bill becomes overdue, the regular discount shall no longer be applicable, and the billed price shall be payable.",
    "If a distributor receives goods without placing an order, receives excess goods beyond the ordered quantity, receives damaged goods, or wishes to return goods for any other reason, the goods must be returned within 3 days from the date of receipt. No returns will be accepted after this period.",
    "If payment remains outstanding for more than 45 days after the expiry of the prescribed credit period, interest shall be charged on the outstanding amount at the rate of 24% per annum.",
    "All disputes shall be subject to the exclusive jurisdiction of the courts in Jaipur, Rajasthan.",
  ],
  hi: [
    "कंपनी द्वारा माल का परिवहन भाड़ा केवल निर्धारित उधारी सीमा के भीतर भुगतान करने पर ही दिया जाएगा।",
    "नियमित छूट केवल निर्धारित उधारी सीमा के भीतर भुगतान करने पर ही मान्य होगी। बिल की भुगतान अवधि समाप्त होने (ओवरड्यू होने) के पश्चात नियमित छूट मान्य नहीं होगी तथा बिलिंग मूल्य ही देय होगा।",
    "यदि वितरक को बिना ऑर्डर के माल प्राप्त होता है, ऑर्डर की गई मात्रा से अधिक माल प्राप्त होता है, माल टूटी-फूटी अवस्था में प्राप्त होता है अथवा किसी अन्य कारण से माल वापस करना हो, तो माल प्राप्ति की तारीख से 3 दिनों के भीतर ही माल वापस किया जा सकता है। इसके पश्चात माल वापसी स्वीकार नहीं की जाएगी।",
    "निर्धारित उधारी सीमा की अवधि समाप्त होने के पश्चात 45 दिनों से अधिक समय तक भुगतान बकाया रहने पर बकाया राशि पर 24% वार्षिक की दर से ब्याज देय होगा।",
    "सभी विवादों के संबंध में केवल जयपुर (राजस्थान) के न्यायालयों का न्यायिक क्षेत्राधिकार मान्य होगा।",
  ],
};

export const getRules = (language = "en", includeAdditional = false) => {
  const lang = language === "hi" ? "hi" : "en";
  return includeAdditional
    ? [...BASE_RULES[lang], ...ADDITIONAL_RULES[lang]]
    : BASE_RULES[lang];
};