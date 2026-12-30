import React, { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import API from "../../services/api";
import { Link } from "react-router-dom";
import { API_ENDPOINTS } from "../../services/endpoints";
import useUsersapi from "../../Apis/GetUsersapi";
import {
  Box,
  Button,
  Input,
  Select,
  Text,
  SimpleGrid,
  VStack,
  useToast,
  FormControl,
  FormLabel,
  HStack,
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  Flex,
  Icon,
  useDisclosure,
} from "@chakra-ui/react";
import { FiSave, FiFileText, FiTrash2, FiPlus } from "react-icons/fi"; // NEW (Dec 2026 - Package HR)
import DraftStatusBar from "./Letters/DraftStatusBar"; // NEW (Dec 2026 - Package HR)
import ConfirmActionModal from "../../components/common/ConfirmActionModal"; // NEW (Dec 2026 - Package HR)
import {
  userDraftApi,
  mergeDraftInto,
  draftPayload,
  stableStringify,
  isDraftNotSetUp,
  draftErrorMessage,
  formatSavedAt,
} from "./Letters/letterDraft"; // NEW (Dec 2026 - Package HR)
import CustomDatePicker from "../../components/common/CustomDatepicker";
import { GoHomeFill } from "react-icons/go";
import { FormErrorMessage } from "@chakra-ui/react";
import { validateEmail, validatePan, validateAadhar, validateContact, validateRequiredFields } from "../../hook/Validation";

// NEW (Dec 2026 - Package HR): the empty form (same fields and defaults as before)
const emptyUserForm = () => ({
  name: "",
  gender: "",
  contact_no: "",
  alternate_contact_no: "",
  date_of_birth: "",
  email: "",
  address_line1: "",
  address_line2: "",
  country: "India",
  state: "",
  city: "",
  district: "",
  area: "",
  pincode: "",
  father_name: "",
  pan_number: "",
  bank_account_number: "",
  aadhar_no: "",
  blood_group: "",
  department_id: "",
  job_role_id: "",
  date_of_joining: "",
  salary: "",
  week_off: "Sunday",

  two_wheeler_allowance_per_km: "",
  four_wheeler_allowance_per_km: "",
  // travelling_per_day: "",
  avg_travel_km_per_day: "",
  city_allowance_per_km: "",
  daily_allowance_with_doc: "",
  daily_allowance_without_doc: "",
  hotel_allowance: "",
   attendance_time: "11 A.M.",
  total_leaves: "",
  authentication_amount: "",
  headquarter: "",
  working_area: "",
  login_time: "",
  logout_time: "",
  visit_upto: "",
  pf: "",
  esi: "",
  approver_id: "",
  reporting_under: "",
  profile_image: null,
});

const AddEmployee = () => {
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [departments, setDepartments] = useState([]);
  const [jobRole, setJobRole] = useState([]);
  const { users } = useUsersapi();
  // const [page, setPage] = useState(1);
  // const [limit, setLimit] = useState(100);
  const navigate = useNavigate();

  const [error, setError] = useState({
    name: "",
    gender: "",
    date_of_birth: "",
    email: "",
    contact_no: "",
    address_line1: "",
    area: "",
    pincode: "",
    father_name: "",
    department_id: "",
    job_role_id: "",
    date_of_joining: "",
    two_travelling_allowance_per_km: "",
    four_travelling_allowance_per_km: "",
    avg_travel_km_per_day: "",
    daily_allowance_with_doc: "",
    city_allowance_per_km: "",
    hotel_allowance: "",
    salary: "",
    week_off: "",
    total_leaves: "",
    headquarter: "",
    working_area: "",
    approver_id: "",
    reporting_under: "",
    aadhar_no: "",
    pan_number: "",
    alternate_contact_no: "",
  bank_account_number: "",
  });

  const requiredFields = [
    "name",
    "gender",
    "email",
    "contact_no",
    "date_of_birth",
    "address_line1",
    "pincode",
    "area",
    "father_name",
    "department_id",
    "job_role_id",
    "date_of_joining",
   "two_wheeler_allowance_per_km",
"four_wheeler_allowance_per_km",
    "avg_travel_km_per_day",
    "city_allowance_per_km",
    "daily_allowance_with_doc",
    "hotel_allowance",
    "salary",
    "total_leaves",
    "headquarter",
    "working_area",
    "approver_id",
    "reporting_under",
    
  ];

  const [areas, setAreas] = useState([]);

  // CHANGED (Dec 2026 - Package HR): the empty form comes from emptyUserForm() (also used by drafts)
  const [formData, setFormData] = useState(emptyUserForm);

  /* ===== NEW (Dec 2026 - Package HR): Save as Draft ===== */
  const [searchParams, setSearchParams] = useSearchParams();
  const [draft, setDraft] = useState(null);          // the open draft (meta)
  const [draftList, setDraftList] = useState([]);    // other saved drafts
  const [savingDraft, setSavingDraft] = useState(false);
  const [draftsNotSetUp, setDraftsNotSetUp] = useState(false);
  const [draftToDelete, setDraftToDelete] = useState(null);
  const deleteConfirm = useDisclosure();
  const savedJson = useRef(null);
  // const [empList, setEmpList] = useState([]);



  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]:
        name === "department_id" ||
          name === "job_role_id" ||
          name === "reporting_under"
          ? Number(value)
          : value,
    }));

    setError((prev) => ({
      ...prev,
      [name]: "",
    }));
  };

//  console.log(formData, "FORM DATA");
  const handleSubmit = async () => {
    const requiredFieldErrors = validateRequiredFields(formData, requiredFields);
    

    const emailError = validateEmail(formData.email);
    const contactError = validateContact(formData.contact_no);
    const aadharError = validateAadhar(formData.aadhar_no);
    const panError = validatePan(formData.pan_number);

    const alternateContactError =
  formData.alternate_contact_no && !/^\d{10}$/.test(formData.alternate_contact_no)
    ? "Alternative contact must be 10 digits"
    : formData.alternate_contact_no && formData.alternate_contact_no === formData.contact_no
    ? "Alternative contact must differ from contact no."
    : "";

const bankAccountError =
  formData.bank_account_number && !/^\d{9,18}$/.test(formData.bank_account_number)
    ? "Bank account number must be 9-18 digits"
    : "";

    const newError = {
      ...requiredFieldErrors,
      email: emailError,
      contact_no: contactError,
      aadhar_no: aadharError,
      pan_number: panError,
        alternate_contact_no: alternateContactError,
  bank_account_number: bankAccountError,
    };

    setError(newError);

    if (Object.values(newError).some((err) => err)) {
      toast({
        title: "Validation Error",
        description:
          newError.email ||
          newError.contact_no ||
          newError.aadhar_no ||
          newError.pan_number || newError.alternate_contact_no || newError.bank_account_number ||
          newError.date_of_joining ||
          "Please fill all required fields",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    try {
      setLoading(true);

      //  CREATE FORMDATA
      const formDataToSend = new FormData();

      //  APPEND ALL FIELDS
      Object.keys(formData).forEach((key) => {
        if (
          key !== "profile_image" &&
          formData[key] !== null &&
          formData[key] !== undefined &&
          formData[key] !== ""
        ) {
          formDataToSend.append(key, formData[key]);
        }
      });
      // console.log(formData, "FORM DATA TO SEND");

      //  FORCE NUMBER CONVERSIONS (IMPORTANT)
      formDataToSend.set("department_id", Number(formData.department_id));
      formDataToSend.set("job_role_id", Number(formData.job_role_id));
      formDataToSend.set("salary", Number(formData.salary));
      formDataToSend.set(
        "four_wheeler_allowance_per_km",
        Number(formData.four_wheeler_allowance_per_km)
      );
       formDataToSend.set(
        "two_wheeler_allowance_per_km",
        Number(formData.two_wheeler_allowance_per_km)
      );
      formDataToSend.set(
        "avg_travel_km_per_day",
        Number(formData.avg_travel_km_per_day)
      );
      formDataToSend.set(
        "city_allowance_per_km",
        Number(formData.city_allowance_per_km)
      );
      formDataToSend.set(
        "daily_allowance_with_doc",
        Number(formData.daily_allowance_with_doc)
      );
      formDataToSend.set(
        "daily_allowance_without_doc",
        Number(formData.daily_allowance_without_doc)
      );
      formDataToSend.set(
        "hotel_allowance",
        Number(formData.hotel_allowance)
      );
      formDataToSend.set(
        "total_leaves",
        Number(formData.total_leaves)
      );
      formDataToSend.set(
        "authentication_amount",
        Number(formData.authentication_amount)
      );
      formDataToSend.set("pf", Number(formData.pf));
      formDataToSend.set("esi", Number(formData.esi));
      formDataToSend.set(
        "attendance_time",
        (formData.attendance_time || "11 A.M.")
      );

      //  DEFAULT VALUE
      formDataToSend.set(
        "week_off",
        formData.week_off ? formData.week_off : "Sunday"
      );

      //  FILE APPEND (VERY IMPORTANT)
      if (formData.profile_image) {
        formDataToSend.append("profile_image", formData.profile_image);
      }

      //  REPORTING UNDER
      if (formData.reporting_under) {
        formDataToSend.set(
          "reporting_under",
          formData.reporting_under
        );
      }

      //  API CALL
      const response = await API.post(
        `${API_ENDPOINTS?.CREATE_USERS}`,
        formDataToSend,
        {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        }
      );

      if (response?.status === 201) {
        // NEW (Dec 2026 - Package HR): the draft has been used, remove it (a failure here is harmless)
        if (draft?.id) {
          userDraftApi.remove(draft.id).catch((e) => console.error("Draft cleanup failed", e));
        }
        toast({
          title: "User created successfully",
          status: "success",
          duration: 3000,
          isClosable: true,
        });

        navigate("/hr-mgmt/change-password", {
          state: {
            userId: response?.data?.id,
            email: response?.data?.email,
            onboarding: true,
          },
        });
      }
    } catch (error) {
  const errorMessage = error?.response?.data?.error || "";

  if (errorMessage.includes("Duplicate entry")) {
    toast({
      title: "Duplicate Email",
      description: "This email is already registered. Try another one.",
      status: "error",
      duration: 3000,
      isClosable: true,
    });
  } else {
    toast({
      title: "Failed to create user",
      description:
        error?.response?.data?.message || "Something went wrong",
      status: "error",
      duration: 3000,
      isClosable: true,
    });
  }
      setLoading(false);
  };
}

  const fetchDepartmentList = async () => {
    try {
      const response = await API.get(API_ENDPOINTS?.get_department);
      if (response?.status === 200) {
        setDepartments(response.data);
      }
    } catch (error) {
      console.log("Department fetch error", error);
    }
  };
  useEffect(() => {
    fetchDepartmentList();
  }, []);

  const fetchRoleList = async (deptId) => {
    try {
      const response = await API.get(
        `${API_ENDPOINTS?.get_jobRole_list}/${deptId}`,
      );
      if (response?.status === 200) {
        setJobRole(response?.data);
      }
    } catch (error) {
      console.log(error, "error");
    }
  };
  


  const handleDepartmentChange = (e) => {
    const deptId = e.target.value;

    setFormData((prev) => ({
      ...prev,
      department_id: deptId,
      job_role_id: "",
    }));

    setError((prev) => ({
      ...prev,
      department_id: "",
      job_role_id: "",
    }));

    if (deptId) {
      fetchRoleList(deptId);
    }
  };

  const handlePincodeChange = async (value) => {
    setFormData((prev) => ({
      ...prev,
      pincode: value,
    }));

    if (value.length === 6) {
      try {
        const res = await API.get(`/getstatecity/${value}`);
        const { state, district, city } = res.data.data;

        setFormData((prev) => ({
          ...prev,
          state,
          district,
          city,
        }));

        // const areaRes = await API.get(`/areas?district=${district}`);
        const areaRes = await API.get(`/areas?pincode=${value}`);

        setAreas(areaRes.data.data);
      } catch (err) {
        console.error("Pincode lookup failed", err);
      }
    }
  };

  /* ===================== NEW (Dec 2026 - Package HR): CREATE USER DRAFTS ===================== */

  const fetchAreasForPincode = async (pin) => {
    if (!pin || String(pin).length !== 6) return;
    try {
      const areaRes = await API.get(`/areas?pincode=${pin}`);
      setAreas(areaRes.data.data || []);
    } catch (err) {
      console.error("Area lookup failed", err);
    }
  };

  const refreshDraftList = async () => {
    try {
      setDraftList(await userDraftApi.list());
    } catch (e) {
      if (isDraftNotSetUp(e)) setDraftsNotSetUp(true);
      else console.error("Draft list error", e);
    }
  };

  const rememberDraft = (d) => {
    setDraft(d || null);
    savedJson.current = d ? stableStringify(d.form_data || {}) : null;
  };

  const openDraft = async (draftId) => {
    try {
      const d = await userDraftApi.get(draftId);
      if (!d) return;
      const restored = mergeDraftInto(emptyUserForm(), d.form_data || {});
      setFormData(restored);
      setError({});
      rememberDraft({ ...d, form_data: draftPayload(restored, ["profile_image"]) });
      if (restored.department_id) fetchRoleList(restored.department_id);
      else setJobRole([]);
      if (String(restored.pincode || "").length === 6) fetchAreasForPincode(restored.pincode);
      else setAreas([]);
      if (searchParams.get("draft") !== String(d.id)) setSearchParams({ draft: String(d.id) }, { replace: true });
      toast({
        title: "Draft loaded",
        description: "Re-select the profile image if needed - images are not kept in drafts.",
        status: "info",
        duration: 3000,
        isClosable: true,
      });
    } catch (e) {
      if (isDraftNotSetUp(e)) setDraftsNotSetUp(true);
      toast({ title: "Could not open the draft", description: draftErrorMessage(e), status: "error", duration: 3000, isClosable: true });
      if (searchParams.get("draft")) setSearchParams({}, { replace: true });
    }
  };

  const startNewForm = () => {
    setFormData(emptyUserForm());
    setError({});
    setJobRole([]);
    setAreas([]);
    rememberDraft(null);
    setSearchParams({}, { replace: true });
  };

  const saveDraft = async () => {
    setSavingDraft(true);
    try {
      const saved = draft?.id
        ? await userDraftApi.update(draft.id, formData)
        : await userDraftApi.create(formData);
      rememberDraft(saved);
      if (saved?.id && searchParams.get("draft") !== String(saved.id)) {
        setSearchParams({ draft: String(saved.id) }, { replace: true });
      }
      toast({
        title: "Draft saved",
        description: formData.profile_image ? "The profile image is not kept in drafts - select it again before creating the user." : undefined,
        status: "success",
        duration: 2500,
        isClosable: true,
      });
      refreshDraftList();
    } catch (e) {
      if (isDraftNotSetUp(e)) setDraftsNotSetUp(true);
      // the open draft was removed by someone else: save it as a new draft next time
      if (e?.response?.status === 404 && draft?.id) rememberDraft(null);
      toast({ title: "Could not save the draft", description: draftErrorMessage(e), status: "error", duration: 3000, isClosable: true });
    } finally {
      setSavingDraft(false);
    }
  };

  const discardOpenDraft = async () => {
    if (!draft?.id) return;
    try {
      await userDraftApi.remove(draft.id);
      toast({ title: "Draft discarded", status: "info", duration: 2000 });
      startNewForm();
      refreshDraftList();
    } catch (e) {
      toast({ title: "Could not discard the draft", description: draftErrorMessage(e), status: "error", duration: 3000, isClosable: true });
    }
  };

  const deleteListedDraft = async () => {
    if (!draftToDelete) return;
    try {
      await userDraftApi.remove(draftToDelete.id);
      toast({ title: "Draft deleted", status: "info", duration: 2000 });
      if (draft?.id === draftToDelete.id) startNewForm();
      refreshDraftList();
    } catch (e) {
      toast({ title: "Could not delete the draft", description: draftErrorMessage(e), status: "error", duration: 3000, isClosable: true });
    } finally {
      deleteConfirm.onClose();
      setDraftToDelete(null);
    }
  };

  // open ?draft=<id> (kept in the address so a page refresh returns to the same draft) and load the list
  useEffect(() => {
    const fromUrl = Number(searchParams.get("draft"));
    if (Number.isInteger(fromUrl) && fromUrl > 0) openDraft(fromUrl);
    refreshDraftList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const draftDirty = savedJson.current
    ? stableStringify(draftPayload(formData, ["profile_image"])) !== savedJson.current
    : false;
  const otherDrafts = draftList.filter((d) => d.id !== draft?.id);

  const lableStyles = {
    fontSize: "12px",
    color: "var(--chakra-colors-dktx-h494949)",
    marginBottom: "3px",
  };

  return (
    <>
      <Box
        bg="surface.card"
        borderRadius="10px"
        px={{ base: 4, md: 6 }}
        py={4}
        // maxW="1200px"
        // mx="auto"
        overflow="hidden"
      >
        <HStack justifyContent="space-between">
          <Breadcrumb color="#8B8D97" padding="10px 0px 1rem 0px">
            <BreadcrumbItem>
              <BreadcrumbLink as={Link} to="/dashboard">
                <GoHomeFill color="#5570F1" />
              </BreadcrumbLink>
            </BreadcrumbItem>

            <BreadcrumbItem>
              <BreadcrumbLink
                as={Link}
                to="/hr-mgmt/view-employee-list"
                color="#8B8D97"
                fontSize="13px"
              >
                Add Employee
              </BreadcrumbLink>
            </BreadcrumbItem>
          </Breadcrumb>
          {/* <Button backgroundColor='#3E60AA' color='white' fontWeight='400' height='36px' fontSize='14px' borderRadius='12px' _hover={{ backgroundColor: '#5570F1' }}><span style={{ fontSize: '18px', paddingRight: '10px' }}><FaPlus /></span> Create a New Product</Button> */}
        </HStack>
        <Text fontSize="2xl" fontWeight="bold" mb={6} textAlign="center">
          Create User
        </Text>

        {/* NEW (Dec 2026 - Package HR): saved drafts */}
        {otherDrafts.length > 0 && (
          <Box mb={4} p={3} border="1px solid" borderColor="blue.100" bg="blue.50" borderRadius="12px">
            <HStack justify="space-between" mb={2} flexWrap="wrap">
              <HStack spacing={2}>
                <Icon as={FiFileText} color="blue.500" />
                <Text fontWeight="600" fontSize="14px">Saved drafts ({otherDrafts.length})</Text>
              </HStack>
              {draft?.id && (
                <Button size="xs" variant="ghost" leftIcon={<FiPlus />} onClick={startNewForm}>
                  Start a new user
                </Button>
              )}
            </HStack>
            <VStack align="stretch" spacing={2} maxH="220px" overflowY="auto">
              {otherDrafts.map((d) => (
                <Flex key={d.id} justify="space-between" align="center" gap={3} p={2} bg="surface.card" borderRadius="8px" flexWrap="wrap">
                  <Box minW={0}>
                    <Text fontSize="13px" fontWeight="600" noOfLines={1}>
                      {d.summary?.name || d.title || "Untitled draft"}
                    </Text>
                    <Text fontSize="11px" color="gray.500" noOfLines={1}>
                      {[d.summary?.email, d.summary?.contact_no].filter(Boolean).join(" · ") || "No contact details yet"}
                      {" · "}saved {formatSavedAt(d.updated_at)}
                      {d.updated_by_name || d.created_by_name ? ` by ${d.updated_by_name || d.created_by_name}` : ""}
                    </Text>
                  </Box>
                  <HStack spacing={1}>
                    <Button size="xs" colorScheme="blue" onClick={() => openDraft(d.id)}>
                      Continue
                    </Button>
                    <Button
                      size="xs"
                      variant="ghost"
                      colorScheme="red"
                      leftIcon={<FiTrash2 />}
                      onClick={() => {
                        setDraftToDelete(d);
                        deleteConfirm.onOpen();
                      }}
                    >
                      Delete
                    </Button>
                  </HStack>
                </Flex>
              ))}
            </VStack>
          </Box>
        )}

        <DraftStatusBar
          draft={draft}
          dirty={draftDirty}
          notSetUp={draftsNotSetUp}
          saving={savingDraft}
          onSave={saveDraft}
          onDiscard={discardOpenDraft}
          discardMessage="The saved details of this user will be removed."
        />

        <VStack spacing={6} align="stretch">
          {/* BASIC DETAILS */}
          <Text fontWeight="bold">Basic Details</Text>

          <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={4}>
            <FormControl isRequired isInvalid={error.name}>
              <FormLabel {...lableStyles} >Name</FormLabel>
              <Input
                name="name"
                value={formData.name ?? ""}
                placeholder="Enter name"
                onChange={handleChange}
              />
              <FormErrorMessage>{error.name}</FormErrorMessage>
            </FormControl>



            <FormControl isRequired isInvalid={error.gender}>
              <FormLabel {...lableStyles}>Select Gender</FormLabel>
              <Select
                fontSize="13px"
                color="gray.400"
                name="gender"
                value={formData.gender ?? ""}
                placeholder="Gender"
                onChange={handleChange}
              >
                <option value="MALE">Male</option>
                <option value="FEMALE">Female</option>
                <option value="OTHER">Other</option>
              </Select>
              <FormErrorMessage>{error.gender}</FormErrorMessage>
            </FormControl>
            <FormControl isRequired isInvalid={error.contact_no}>
              <FormLabel {...lableStyles}>Contact No.</FormLabel>
              <Input
                name="contact_no"
                placeholder="Enter your Contact No"
                maxLength={10}
                value={formData.contact_no}
                onChange={(e) => {
                  const value = e.target.value.replace(/\D/g, "");
                  if (value.length <= 10) {
                    setFormData((prev) => ({
                      ...prev, contact_no: value,
                    }))
                    setError((prev) => ({
                      ...prev, contact_no: "",
                    }))
                  }
                }}
              />

              <FormErrorMessage>{error.contact_no}</FormErrorMessage>
            </FormControl>

            <FormControl isInvalid={error.alternate_contact_no}>
  <FormLabel {...lableStyles}>Alternative Contact No.</FormLabel>
  <Input
    name="alternate_contact_no"
    placeholder="Enter Alternative Contact No"
    maxLength={10}
    value={formData.alternate_contact_no}
    onChange={(e) => {
      const value = e.target.value.replace(/\D/g, "");
      if (value.length <= 10) {
        setFormData((prev) => ({ ...prev, alternate_contact_no: value }));
        setError((prev) => ({ ...prev, alternate_contact_no: "" }));
      }
    }}
  />
  <FormErrorMessage>{error.alternate_contact_no}</FormErrorMessage>
</FormControl>

            <FormControl isRequired isInvalid={error.date_of_birth}>
              <CustomDatePicker
                label="Date of Birth"
                name="date_of_birth"
                value={formData.date_of_birth}
                onChange={(date) => {
                  setFormData((prev) => ({
                    ...prev,
                    date_of_birth: date,
                  }));
                  setError((prev) => ({
                    ...prev,
                    date_of_joining: "",
                  }))
                }}
                placeholder="Select date of Birth"
              />
            </FormControl>
            <FormControl >
              <FormLabel {...lableStyles}>Profile Image</FormLabel>
              {/* NEW (Dec 2026 - Package HR): a draft cannot keep a file */}
              {draft && !formData.profile_image && (
                <Text fontSize="11px" color="orange.600" mb={1}>Not kept in drafts - select it again.</Text>
              )}

              <Input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files[0];

                  setFormData((prev) => ({
                    ...prev,
                    profile_image: file,
                  }));
                }}
              />
            </FormControl>
        
            <FormControl isRequired isInvalid={error.email}>
              <FormLabel {...lableStyles}>Email</FormLabel>
              <Input
                name="email"
                placeholder="Enter Email"
                value={formData.email}
                onChange={(e) => {
                  const value = e.target.value;
                  setFormData((prev) => ({
                    ...prev, email: value,
                  }))
                  setError((prev) => ({
                    ...prev,
                    email: ""
                  }))
                }}
              />
              <FormErrorMessage>{error.email}</FormErrorMessage>
            </FormControl>
          </SimpleGrid>

          {/* ADDRESS */}
          <Text fontWeight="bold">Address</Text>
          <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
            <FormControl isRequired isInvalid={error.address_line1}>
              <FormLabel {...lableStyles}>Address</FormLabel>
              <Input
                name="address_line1"
                value={formData.address_line1 ?? ""}
                placeholder="Address Line 1"
                onChange={handleChange}
              />
              <FormErrorMessage>{error.address_line1}</FormErrorMessage>
            </FormControl>
            <FormControl>
              <FormLabel {...lableStyles}>Address</FormLabel>
              <Input
                name="address_line2"
                value={formData.address_line2 ?? ""}
                placeholder="Address Line 2"
                onChange={handleChange}
              />
            </FormControl>
            <FormControl isRequired isInvalid={error.pincode}>
              <FormLabel {...lableStyles}>Pincode</FormLabel>
              <Input
                name="pincode"
                maxLength={6}
                value={formData.pincode}
                onChange={(e) => handlePincodeChange(e.target.value)}
              />
              <FormErrorMessage>{error.pincode}</FormErrorMessage>
            </FormControl>
            <FormControl>
              <FormLabel {...lableStyles}>Country</FormLabel>
              <Input
                name="country"
                value={formData.country}
                onChange={handleChange}
              />
            </FormControl>
            <FormControl >
              <FormLabel {...lableStyles}>State</FormLabel>
              <Input name="state" value={formData.state || ""} isReadOnly />
            </FormControl>
            <FormControl>
              <FormLabel {...lableStyles}>City</FormLabel>
              <Input name="city" value={formData.city || ""} isReadOnly />
            </FormControl>
            <FormControl>
              <FormLabel {...lableStyles}>District</FormLabel>
              <Input
                name="district"
                value={formData.district || ""}
                isReadOnly
              />
            </FormControl>

            <FormControl isRequired isInvalid={error.area}>
              <FormLabel {...lableStyles}>Select Area</FormLabel>
              <Select
                placeholder="Select Area"
                value={formData.area}
                isDisabled={!areas.length}
                onChange={(e) => {
                  setFormData((prev) => ({
                    ...prev,
                    area: e.target.value,
                  }));

                  setError((prev) => ({
                    ...prev,
                    area: "",
                  }));
                }}
              >
                {areas.map((a, index) => (
                  <option key={index} value={a.officename}>
                    {a.officename}
                  </option>
                ))}
              </Select>
              <FormErrorMessage>{error.area}</FormErrorMessage>
            </FormControl>
          </SimpleGrid>

          {/* PERSONAL INFO */}
          <Text fontWeight="bold">Personal Info</Text>
          <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
            <FormControl isRequired isInvalid={error.father_name}>
              <FormLabel {...lableStyles}>Father's Name</FormLabel>
              <Input
                name="father_name"
                value={formData.father_name ?? ""}
                placeholder="Father Name"
                onChange={handleChange}
              />
              <FormErrorMessage>{error.father_name}</FormErrorMessage>
            </FormControl>

            <FormControl isRequired isInvalid={error.pan_number}>
              <FormLabel {...lableStyles}>Pan Number</FormLabel>
              <Input
                name="pan_number"
                placeholder="PAN Number"
                maxLength={10}
                value={formData.pan_number}
                onChange={(e) => {
                  const value = e.target.value
                    .toUpperCase()
                    .replace(/[^A-Z0-9]/g, "");

                  if (value.length <= 10) {
                    setFormData((prev) => ({
                      ...prev,
                      pan_number: value,
                    }));
                    setError((prev) => ({
                      ...prev,
                      pan_number: "",
                    }))
                  }
                }}
              />
              <FormErrorMessage>{error.pan_number}</FormErrorMessage>
            </FormControl>
            <FormControl isRequired isInvalid={error.aadhar_no}>
              <FormLabel {...lableStyles}>Aadhar No.</FormLabel>
              <Input
                name="aadhar_no"
                placeholder="Aadhar No"
                maxLength={12}
                value={formData.aadhar_no}
                onChange={(e) => {
                  const value = e.target.value.replace(/\D/g, "");
                  if (value.length <= 12) {
                    setFormData((prev) => ({
                      ...prev,
                      aadhar_no: value,
                    }));
                    setError((prev) => ({
                      ...prev,
                      aadhar_no: "",
                    }))
                  }
                }}
              />
              <FormErrorMessage>{error.aadhar_no}</FormErrorMessage>

            </FormControl>
            <FormControl isInvalid={error.bank_account_number}>
  <FormLabel {...lableStyles}>Bank Account No.</FormLabel>
  <Input
    name="bank_account_number"
    placeholder="Bank Account No"
    maxLength={18}
    value={formData.bank_account_number}
    onChange={(e) => {
      const value = e.target.value.replace(/\D/g, "");
      if (value.length <= 18) {
        setFormData((prev) => ({ ...prev, bank_account_number: value }));
        setError((prev) => ({ ...prev, bank_account_number: "" }));
      }
    }}
  />
  <FormErrorMessage>{error.bank_account_number}</FormErrorMessage>
</FormControl>
            <FormControl >
              <FormLabel {...lableStyles}>Blood Group</FormLabel>
              <Select name="blood_group" value={formData.blood_group ?? ""} placeholder="Select Blood Group" onChange={handleChange}>
                <option value="A+">A+</option>
                <option value="A-">A-</option>
                <option value="B+">B+</option>
                <option value="B-">B-</option>
                <option value="AB+">AB+</option>
                <option value="AB-">AB-</option>
                <option value="O+">O+</option>
                <option value="O-">O-</option>
              </Select>
            </FormControl>
          </SimpleGrid>

          {/* JOB DETAILS */}
          <Text fontWeight="bold">Job Details</Text>
          <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
            <FormControl isRequired isInvalid={error.department_id}>
              <FormLabel {...lableStyles}>Department Name</FormLabel>
              <Select
                placeholder="Select Department"
                fontSize="13px"
                color="gray.400"
                value={formData.department_id}
                onChange={handleDepartmentChange}
              >
                {departments.map((dept) => (
                  <option key={dept.id} value={dept.id}>
                    {" "}
                    {dept.name}{" "}
                  </option>
                ))}
              </Select>
              <FormErrorMessage>{error.department_id}</FormErrorMessage>
            </FormControl>

            <FormControl isRequired isInvalid={error.job_role_id}>
              <FormLabel {...lableStyles}>Job Role Name</FormLabel>
              <Select
                placeholder="Select Job Role"
                fontSize="13px"
                color="gray.400"
                value={formData.job_role_id}
                name="job_role_id"
                onChange={handleChange}
                isDisabled={!jobRole.length}
              >
                {jobRole.map((role) => (
                  <option key={role.id} value={role.id}>
                    {" "}
                    {role.name}{" "}
                  </option>
                ))}
              </Select>
              <FormErrorMessage>{error.job_role_id}</FormErrorMessage>
            </FormControl>

            <FormControl isRequired isInvalid={error.date_of_joining}>
              <CustomDatePicker
                label="Date of Joining"
                name="date_of_joining"
                value={formData.date_of_joining}
                onChange={(date) => {
                  setFormData((prev) => ({
                    ...prev,
                    date_of_joining: date,
                  }));

                  setError((prev) => ({
                    ...prev,
                    date_of_joining: "",
                  }));
                }}
                placeholder="Select date of joining"
              />

              <FormErrorMessage>{error.date_of_joining}</FormErrorMessage>
            </ FormControl>
            <FormControl isRequired isInvalid={error.salary}>
              <FormLabel {...lableStyles}>Annual Basic Salary</FormLabel>
              <Input
                name="salary"
                value={formData.salary ?? ""}
                placeholder="Salary"
                onChange={handleChange}
              />
              <FormErrorMessage>{error.salary}</FormErrorMessage>
            </FormControl>  


            <FormControl isRequired isInvalid={error.two_wheeler_allowance_per_km}>
              <FormLabel {...lableStyles}>
                Two wheeler Travelling Allowance Per K.M.
              </FormLabel>
              <Input
                name="two_wheeler_allowance_per_km"
                value={formData.two_wheeler_allowance_per_km ?? ""}
                placeholder=" Two Wheeler Travelling Allowance (per km)"
                onChange={handleChange}
              />
              <FormErrorMessage>{error.two_wheeler_allowance_per_km}</FormErrorMessage>
            </FormControl>

            <FormControl isRequired isInvalid={error.four_wheeler_allowance_per_km}>
              <FormLabel {...lableStyles}>
                Four wheeler Travelling Allowance Per K.M.
              </FormLabel>
              <Input
                name="four_wheeler_allowance_per_km"
                value={formData.four_wheeler_allowance_per_km ?? ""}
                placeholder=" Four Wheeler Travelling Allowance (per km)"
                onChange={handleChange}
              />
              <FormErrorMessage>{error.four_wheeler_allowance_per_km}</FormErrorMessage>
            </FormControl>

            <FormControl isRequired isInvalid={error.avg_travel_km_per_day} >
              <FormLabel {...lableStyles}>
                Avg. Travelling Per Day (In K.M.)
              </FormLabel>
              <Input
                name="avg_travel_km_per_day"
                value={formData.avg_travel_km_per_day ?? ""}
                placeholder="Avg Travel / Day (km)"
                onChange={handleChange}
              />
              <FormErrorMessage>{error.avg_travel_km_per_day}</FormErrorMessage>
            </FormControl>

            <FormControl isRequired isInvalid={error.city_allowance_per_km}>
              <FormLabel {...lableStyles}>City Allowance (Per K.M.)</FormLabel>
              <Input
                name="city_allowance_per_km"
                value={formData.city_allowance_per_km ?? ""}
                placeholder="City Allowance (per km)"
                onChange={handleChange}
              />
              <FormErrorMessage>{error.city_allowance_per_km}</FormErrorMessage>
            </FormControl>
            <FormControl isRequired isInvalid={error.daily_allowance_with_doc}>
              <FormLabel {...lableStyles}>Daily Allowance</FormLabel>
              <Input
                name="daily_allowance_with_doc"
                value={formData.daily_allowance_with_doc ?? ""}
                placeholder="Daily Allowance "
                onChange={handleChange}
              />
              <FormErrorMessage>{error.daily_allowance_with_doc}</FormErrorMessage>
            </FormControl>
            {/* <FormControl>
              <FormLabel {...lableStyles}> Daily Allowance (without DOC)</FormLabel>
              <Input name="daily_allowance_without_doc"
                value={formData.daily_allowance_without_doc ?? ""}
                placeholder="Daily Allowance (without doc)" onChange={handleChange} />
            </FormControl> */}
            <FormControl isRequired isInvalid={error.hotel_allowance}>
              <FormLabel {...lableStyles}>Hotel Allowance</FormLabel>
              <Input
                name="hotel_allowance"
                value={formData.hotel_allowance ?? ""}
                placeholder="Hotel Allowance"
                onChange={handleChange}
              />
              <FormErrorMessage>{error.hotel_allowance}</FormErrorMessage>
            </FormControl>
            <FormControl isRequired isInvalid={error.week_off}>
              <FormLabel {...lableStyles}>Select Week Off</FormLabel>
              <Select
                name="week_off"
                fontSize="13px"
                color="var(--chakra-colors-tx-gray-700)"
                placeholder="Select Week Off"
                value={formData.week_off ? formData.week_off : "Sunday"}
                onChange={handleChange}
              >
                <option value="Monday">Monday</option>
                <option value="Tuesday">Tuesday</option>
                <option value="Wednesday">Wednesday</option>
                <option value="Thursday">Thursday</option>
                <option value="Friday">Friday</option>
                <option value="Saturday">Saturday</option>
                <option value="Sunday">Sunday</option>
              </Select>
              <FormErrorMessage>{error.week_off}</FormErrorMessage>
            </FormControl>
            <FormControl isRequired isInvalid={error.total_leaves}>
              <FormLabel {...lableStyles}>Total Leaves</FormLabel>
              <Input name="total_leaves" value={formData.total_leaves ?? ""} onChange={handleChange} />
              <FormErrorMessage>{error.total_leaves}</FormErrorMessage>
            </FormControl>
            <FormControl isRequired isInvalid={error.headquarter}>
              <FormLabel {...lableStyles}>Headquarter</FormLabel>
              <Input name="headquarter" value={formData.headquarter ?? ""} onChange={handleChange} />
              <FormErrorMessage>{error.headquarter}</FormErrorMessage>
            </FormControl>
            <FormControl isRequired isInvalid={error.working_area}>
              <FormLabel {...lableStyles}>Working Area</FormLabel>
              <Input name="working_area" value={formData.working_area ?? ""} onChange={handleChange} />
              <FormErrorMessage>{error.working_area}</FormErrorMessage>
            </FormControl>
            <FormControl isRequired isInvalid={error.approver_id} >
              <FormLabel {...lableStyles}>Approver Name</FormLabel>
              <Select
                name="approver_id"
                value={formData.approver_id ?? ""}
                placeholder="Select Approver"
                onChange={handleChange}
              >
                {users?.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name}
                  </option>
                ))}
              </Select>
              <FormErrorMessage>{error.approver_id}</FormErrorMessage>
            </FormControl>

            <FormControl>
              <FormLabel>Reporting Under</FormLabel>
              <Select
                name="reporting_under"
                value={formData.reporting_under}
                onChange={handleChange}
              >
                <option value="">Select Manager</option>
                {users?.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name}
                  </option>
                ))}
              </Select>
            </FormControl>
          </SimpleGrid>



          <Text fontWeight="bold">Office Timing & Payroll</Text>
          <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
            <FormControl>
              <FormLabel {...lableStyles}>Login Time</FormLabel>
              <Input type="time" name="login_time" onChange={handleChange} value={formData.login_time || "10:00:P.M"}
              />
            </FormControl>

            <FormControl>
              <FormLabel {...lableStyles}>Logout Time</FormLabel>
              <Input type="time" name="logout_time" onChange={handleChange} value={formData.logout_time} />
            </FormControl>

            <FormControl>
              <FormLabel {...lableStyles}>Visit UpTo</FormLabel>
              <Input type="time" name="visit_upto" onChange={handleChange} value={formData.visit_upto}/>
            </FormControl>

            <FormControl>
              <FormLabel {...lableStyles}>Attendance Time</FormLabel>
              <Input
                name="attendance_time"
                value={formData.attendance_time}
                onChange={handleChange}
              />
            </FormControl>

            <FormControl>
              <FormLabel {...lableStyles}>Authentication Amount</FormLabel>
              <Input name="authentication_amount" value={formData.authentication_amount ?? ""} onChange={handleChange} />
            </FormControl>

            <FormControl>
              <FormLabel {...lableStyles}>PF Amount</FormLabel>
              <Input name="pf" value={formData.pf ?? ""} onChange={handleChange} />
            </FormControl>

            <FormControl>
              <FormLabel {...lableStyles}>ESI Amount</FormLabel>
              <Input name="esi" value={formData.esi ?? ""} onChange={handleChange} />
            </FormControl>
          </SimpleGrid>
<Box textAlign="center" mt={1}>
          {/* NEW (Dec 2026 - Package HR) */}
          <Button
            variant="outline"
            colorScheme="orange"
            fontWeight="500"
            fontSize="14px"
            px={8}
            mr={3}
            borderRadius="12px"
            leftIcon={<FiSave />}
            isLoading={savingDraft}
            loadingText="Saving..."
            isDisabled={draftsNotSetUp || loading}
            onClick={saveDraft}
          >
            Save as Draft
          </Button>
          <Button
             bg="#237086" fontWeight="500" 
                fontSize="14px" color="white"
                _hover={{ bg: "#1B5A6B" }}
                 px={12} borderRadius="12px"
            isLoading={loading}
            onClick={handleSubmit}
          >
            Create User
          </Button>
</Box>


          {/* <DocumentUploadTable/> */}
        </VStack>
      </Box>

      {/* NEW (Dec 2026 - Package HR) */}
      <ConfirmActionModal
        isOpen={deleteConfirm.isOpen}
        onClose={() => {
          deleteConfirm.onClose();
          setDraftToDelete(null);
        }}
        tone="danger"
        title="Delete this draft?"
        message={<>The saved details of <b>{draftToDelete?.summary?.name || draftToDelete?.title || "this user"}</b> will be removed.</>}
        confirmLabel="Delete"
        onConfirm={deleteListedDraft}
      />
    </>
  );
};

export default AddEmployee;
