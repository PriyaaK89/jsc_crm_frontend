import React, { useEffect, useState } from "react";
import { Modal, ModalOverlay, ModalContent, ModalHeader, ModalCloseButton, ModalBody, ModalFooter,
    Button, VStack, FormControl, FormLabel, Input, Select, Text, useToast, Spinner, Flex, Box, HStack, Alert, AlertIcon,} from "@chakra-ui/react";
import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";
import ReactSelect from "react-select";
import CollectionAreaSelector from "../../pages/BusinessDevelopment/CollectionAreasInfo";

const SELECT_ALL_OPTION = { value: "ALL", label: "Select All Categories" };

const EditEmpIndividualTargetModal = ({
    isEditModalOpen,
    onEditModalClose,
    selectedId,
    getEmployeeTargets,
}) => {

    // ================= TOAST =================
    const toast = useToast();


    // ================= STATES =================
    const [loading, setLoading] = useState(false);

    const [btnLoading, setBtnLoading] = useState(false);

    const [categories, setCategories] = useState([]);

    // collection areas (ids of the employee's ASSIGNED area rows)
    const [collectionAreaIds, setCollectionAreaIds] = useState([]);
    const [collectionAreaCount, setCollectionAreaCount] = useState(0);
    // saved on this target but no longer assigned to the employee
    const [removedAreaLabels, setRemovedAreaLabels] = useState([]);

    const [empTargetInfo, setEmpTargetInfo] = useState({
        // user_name,
        user_id: "",
        role: "",
        target_type: "",
        duration_type: "",
        start_date: "",
        target_amount: "",
        categories: [],
    });



    // ================= RESET FORM =================
    const resetForm = () => {

        setEmpTargetInfo({
            user_id: "",
            role: "",
            target_type: "",
            duration_type: "",
            start_date: "",
            target_amount: "",
            categories: [],
        });

        setCollectionAreaIds([]);
        setCollectionAreaCount(0);
        setRemovedAreaLabels([]);
    };



    // ================= CLOSE MODAL =================
    const handleClose = () => {

        resetForm();

        onEditModalClose();
    };



    // ================= FETCH STOCK CATEGORIES =================
    const getStockCategories = async () => {

        try {

            const response = await API.get(API_ENDPOINTS.View_stock_category);

            setCategories(response?.data?.data || []);

        } catch (error) {

            console.log(error, "Error");

            toast({
                title: "Error",
                description: "Failed to fetch categories",
                status: "error",
                duration: 3000,
                isClosable: true,
            });
        }
    };



    // ================= GET TARGET INFO =================
    const getEmpTargetInfoById = async () => {

        if (!selectedId) return;

        try {

            setLoading(true);

            const response = await API.get(
                `${API_ENDPOINTS.get_individual_targets_by_id}/${selectedId}`
            );

            const data = response?.data?.data;

            setEmpTargetInfo({
                user_id: data?.user_id || "",
                user_name: data?.user_name || "",
                role: data?.role || "",
                target_type: data?.target_type || "",
                duration_type: data?.duration_type || "",
                start_date: data?.start_date?.split("T")[0] || "",
                target_amount: data?.target_amount || "",
                categories: data?.category_ids
                    ? data.category_ids.split(",").map(Number)
                    : [],
            });

            // pre-select the areas saved on this target
            const savedAreas = data?.collection_areas || [];

            setCollectionAreaIds([
                ...new Set(savedAreas.map((a) => a.assigned_area_id).filter(Boolean)),
            ]);

            setRemovedAreaLabels(
                savedAreas.filter((a) => !a.assigned_area_id).map((a) => a.label)
            );

        } catch (error) {

            console.log(error, "Error");

            toast({
                title: "Error",
                description: "Failed to fetch target details",
                status: "error",
                duration: 3000,
                isClosable: true,
            });

        } finally {

            setLoading(false);
        }
    };



    // ================= USE EFFECT =================
    useEffect(() => {

        if (isEditModalOpen && selectedId) {
            getEmpTargetInfoById();
        }

    }, [selectedId, isEditModalOpen]);


    useEffect(() => {

        if (isEditModalOpen) {
            getStockCategories();
        }

    }, [isEditModalOpen]);



    // ================= HANDLE CHANGE =================
    const handleChange = (e) => {

        const { name, value } = e.target;

        setEmpTargetInfo((prev) => ({
            ...prev,
            [name]: value,
        }));
    };



    // ================= CATEGORY SELECT =================
    const categoryOptions = categories.map((cat) => ({
        value: Number(cat.id),
        label: cat.name,
    }));

    // show the saved ids as selected options
    const selectedCategoryOptions = categoryOptions.filter((opt) =>
        empTargetInfo.categories.includes(opt.value)
    );

    const allSelected =
        categoryOptions.length > 0 &&
        selectedCategoryOptions.length === categoryOptions.length;

    // hide the "Select All" option once everything is selected
    const selectOptions = allSelected
        ? categoryOptions
        : [SELECT_ALL_OPTION, ...categoryOptions];

    const handleCategoryChange = (selected) => {

        const picked = selected || [];

        const selectAll = picked.some(
            (opt) => opt.value === SELECT_ALL_OPTION.value
        );

        setEmpTargetInfo((prev) => ({
            ...prev,
            categories: (selectAll ? categoryOptions : picked).map((opt) => opt.value),
        }));
    };



    // ================= HANDLE UPDATE =================
    const handleEditEmpTargets = async () => {

        const isSale = empTargetInfo.target_type === "SALE";

        if (isSale && empTargetInfo.categories.length === 0) {

            toast({
                title: "Validation Error",
                description: "Please select at least one category",
                status: "warning",
                duration: 3000,
                isClosable: true,
            });

            return;
        }

        const isCollection = empTargetInfo.target_type === "COLLECTION";

        if (isCollection && collectionAreaCount > 0 && collectionAreaIds.length === 0) {

            toast({
                title: "Validation Error",
                description: "Please select at least one collection area",
                status: "warning",
                duration: 3000,
                isClosable: true,
            });

            return;
        }

        try {

            setBtnLoading(true);

            await API.put(
                `${API_ENDPOINTS.edit_individual_target}/${selectedId}`,
                {
                    ...empTargetInfo,
                    // categories only apply to SALE targets
                    categories: isSale ? empTargetInfo.categories : [],
                    // areas only apply to COLLECTION targets
                    collection_area_ids: isCollection ? collectionAreaIds : [],
                }
            );

            toast({
                title: "Success",
                description: "Employee target updated successfully",
                status: "success",
                duration: 3000,
                isClosable: true,
            });

            getEmployeeTargets();

            handleClose();

        } catch (error) {

            console.log(error, "Error in updating!");

            toast({
                title: "Error",
                description:
                    error?.response?.data?.message ||
                    "Failed to update target",
                status: "error",
                duration: 3000,
                isClosable: true,
            });

        } finally {

            setBtnLoading(false);
        }
    };



    return (
        <>
            <Modal isOpen={isEditModalOpen} onClose={handleClose} isCentered size="lg" scrollBehavior="inside">
                <ModalOverlay />
                <ModalContent borderRadius="20px" overflow="hidden" >
                    <Box bg="dkbg.hc3dae0" px={6} py={6} borderBottom="1px solid" borderColor="gray.100" >
                        <ModalHeader p={0}>
                            <VStack spacing={2} align="start" >
                                <HStack>
                                    <Text fontSize="16px" fontWeight="600" color="var(--chakra-colors-tx-gray-700)" > Edit Employee Target </Text>
                                    <Text fontSize="13px" fontWeight="500">({empTargetInfo?.user_name})</Text>
                                </HStack>
                            </VStack>
                        </ModalHeader>
                        <ModalCloseButton top="10px" right="10px" />
                    </Box>


                    <ModalBody pb={6}>
                        {loading ? (
                            <Flex justify="center" align="center" py={10}>
                                <Spinner size="lg" color="blue.500" />
                            </Flex>
                        ) : (

                            <VStack spacing={5} align="stretch">

                                {/* ROLE */}

                                <FormControl>
                                    <FormLabel fontSize="14px" fontWeight="600" color="var(--chakra-colors-tx-gray-700)" > Role </FormLabel>
                                    <Input name="role" value={empTargetInfo?.role} onChange={handleChange} placeholder="Enter role" bg="gray.50" fontSize="14px" color="var(--chakra-colors-tx-gray-600)" />
                                </FormControl>

                                <FormControl>

                                    <FormLabel fontSize="14px" fontWeight="600" color="var(--chakra-colors-tx-gray-700)" >
                                        Target Type
                                    </FormLabel>

                                    <Select name="target_type" value={empTargetInfo?.target_type} onChange={handleChange} bg="gray.50"  fontSize="14px" color="var(--chakra-colors-tx-gray-600)">
                                        <option value=""> Select Target Type </option>
                                        <option value="SALE"> SALES </option>
                                        <option value="COLLECTION"> COLLECTION </option>
                                        <option value="NEW_DISTRIBUTOR"> NEW DISTRIBUTOR </option>
                                    </Select>

                                </FormControl>

                                <FormControl>
                                    <FormLabel fontSize="14px" fontWeight="600" color="var(--chakra-colors-tx-gray-700)"> Duration Type </FormLabel>
                                    <Select name="duration_type" value={empTargetInfo?.duration_type} onChange={handleChange} bg="gray.50"  fontSize="14px" color="var(--chakra-colors-tx-gray-600)" >
                                        <option value=""> Select Duration </option>
                                        <option value="MONTHLY"> MONTHLY </option>
                                        <option value="QUARTERLY"> QUARTERLY </option>
                                        <option value="HALF_YEARLY"> HALF YEARLY </option>
                                        <option value="YEARLY"> YEARLY </option>
                                    </Select>
                                </FormControl>

                                <FormControl>
                                    <FormLabel fontSize="14px" fontWeight="600" color="var(--chakra-colors-tx-gray-700)" > Start Date </FormLabel>
                                    <Input type="date" name="start_date" value={empTargetInfo?.start_date} onChange={handleChange} bg="gray.50"  fontSize="14px" color="var(--chakra-colors-tx-gray-600)"/>
                                </FormControl>

                                <FormControl>
                                    <FormLabel fontSize="14px" fontWeight="600" color="var(--chakra-colors-tx-gray-700)" >
                                        Target Amount
                                    </FormLabel>
                                    <Input
                                        type="number"
                                        name="target_amount"
                                        value={empTargetInfo?.target_amount}
                                        onChange={handleChange}
                                        placeholder="Enter target amount"
                                        bg="gray.50"  fontSize="14px" color="var(--chakra-colors-tx-gray-600)"/>

                                </FormControl>

                                {/* ASSIGNED AREAS (COLLECTION only) */}
                                {empTargetInfo.target_type === "COLLECTION" && empTargetInfo.user_id && (
                                    <>
                                        {removedAreaLabels.length > 0 && (
                                            <Alert status="warning" borderRadius="8px" fontSize="13px">
                                                <AlertIcon />
                                                No longer assigned to this employee, and will be removed
                                                from this target if you update: {removedAreaLabels.join(", ")}
                                            </Alert>
                                        )}
                                        <CollectionAreaSelector
                                            employeeId={empTargetInfo.user_id}
                                            value={collectionAreaIds}
                                            onChange={setCollectionAreaIds}
                                            onLoaded={(list) => setCollectionAreaCount(list.length)}
                                        />
                                    </>
                                )}

                                {/* PRODUCT CATEGORIES (SALE only) */}
                                {empTargetInfo.target_type === "SALE" && (
                                    <FormControl isRequired>
                                        <FormLabel fontSize="14px" fontWeight="600" color="var(--chakra-colors-tx-gray-700)">
                                            Product Categories
                                        </FormLabel>
                                        <ReactSelect classNamePrefix="crm-rs" /* NEW (Dec 2026): dark theme styles in App.css */
                                            isMulti
                                            options={selectOptions}
                                            value={selectedCategoryOptions}
                                            onChange={handleCategoryChange}
                                            placeholder="Select Categories"
                                            closeMenuOnSelect={false}
                                            styles={{
                                                menu: (base) => ({ ...base, position: "static" }),
                                            }}
                                        />
                                    </FormControl>
                                )}

                            </VStack>
                        )}

                    </ModalBody>

                    <ModalFooter gap={3}>

                        <Button variant="ghost" onClick={handleClose} >
                            Cancel
                        </Button>

                        <Button  onClick={handleEditEmpTargets} isLoading={btnLoading} loadingText="Updating"
                        bg="#237086" color="white"
                        _hover={{ bg: "#1B5A6B" }} fontWeight="500"
                        borderRadius="12px"
                        minW="160px" fontSize="14px">
                            Update Target
                        </Button>

                    </ModalFooter>

                </ModalContent>

            </Modal>
        </>
    );
};

export default EditEmpIndividualTargetModal;