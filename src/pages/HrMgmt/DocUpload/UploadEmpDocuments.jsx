import React from "react";
import { Box, Text, VStack, Divider, Button } from "@chakra-ui/react";
import DocumentRow from "./DocumentRow";
import { useLocation, useNavigate } from "react-router-dom";
import { usePermissions } from "../../../context/PermissionContext";


const DOCUMENTS = [
  { label: "Old Salary Slip", type: "old_salary_slip" },
  { label: "Experience Certificate", type: "experience_certificate" },
  { label: "Education Certificate", type: "education_certificate" },
  { label: "PAN Card", type: "pan_card" },
  { label: "Aadhar Card", type: "aadhar_card" },
  { label: "Voter Card", type: "voter_card" },
  { label: "Driving Licence", type: "driving_licence" },
  { label: "Bank Passbook", type: "bank_passbook" },
  { label: "Address Proof", type: "address_proof" },
];

const UploadEmpDocuments = () => {
    const location = useLocation();
const navigate = useNavigate();

const { userId, email, mustChangePassword, onboarding } = location.state || {};
const { can } = usePermissions();
console.log(location.state , "location");

console.log(typeof(mustChangePassword) ,"type of mustChangePassword");

const handleNext = () => {
  if (onboarding) {
    if (can("MANAGE_USER_PERMISSIONS")) {
      navigate(`/hr-mgmt/assign-permissions/${userId}`, {
        state: { onboarding: true },
      });
    } else {
      navigate("/dashboard");
    }
  } else if (Number(mustChangePassword) === 1) {
    navigate("/hr-mgmt/change-password", {
      state: {
        userId,
        email,
      },
    });
  } else {
    navigate("/dashboard"); // or wherever you want to go next
  }
};

console.log(userId, "usersID");
console.log(email, "email");
console.log(mustChangePassword, "mustChangePassword");

  return (
    <Box  bg="surface.card" rounded="md" p={5} >
      <Text fontSize="lg" fontWeight="bold" mb={6}>
        Upload Employee Documents
      </Text>

      <VStack spacing={4} align="stretch" divider={<Divider />} >
        {DOCUMENTS.map((doc) => (
          <DocumentRow
            key={doc.type}
            label={doc.label}
            documentType={doc.type}
            userId={userId}
            email={email}
            mustChangePassword={mustChangePassword}
          />
        ))}
      </VStack>
        <Box mt={6} textAlign="center">
        <Button colorScheme="blue" onClick={handleNext} mt={5} minW="200px">
          Next
        </Button>
      </Box>
    </Box>
  );
};

export default UploadEmpDocuments;
