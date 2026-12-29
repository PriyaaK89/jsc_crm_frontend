import { Box, Text, FormControl, FormLabel, Input, Select, SimpleGrid, VStack, Button, Breadcrumb, BreadcrumbItem, BreadcrumbLink, HStack, useToast, Checkbox } from "@chakra-ui/react";
import React, { useState } from "react";
import { GoHomeFill } from "react-icons/go";
import { Link } from "react-router-dom";
import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";

const INITIAL_FORM = {
  name: "",
  parent_id: "",
  hide_from_marketing: 0,
};

const CreateStockGroup = () => {

  const toast = useToast();
  const [loading, setLoading] = useState(false);

  const [formData, setFormData] = useState(INITIAL_FORM);

  // handle change
  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // submit
  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const payload = {
        ...formData,
        parent_id: formData.parent_id === "null" ? null : formData.parent_id,
        hide_from_marketing: formData.hide_from_marketing ? 1 : 0,
      };

      const response = await API.post(
        API_ENDPOINTS.create_stock_group,
        payload
      );

      if (response.status === 201) {
        toast({
          title: "Stock Group Created Successfully",
          status: "success",
          duration: 3000,
        });

        // optional: reset form
        setFormData(INITIAL_FORM);
      }

    } catch (error) {
      toast({
        title: "Failed to create Stock Group",
        status: "error",
        duration: 3000,
      });

      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box bg="surface.card" px={6} py={4}>

      {/* Top */}
      <HStack justifyContent="space-between">
        <Breadcrumb color="#8B8D97" padding="10px 0px 1rem 0px">
          <BreadcrumbItem>
            <BreadcrumbLink as={Link} to="/dashboard">
              <GoHomeFill color="#5570F1" />
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbItem>
            <BreadcrumbLink as={Link} color="#8B8D97" fontSize="13px" isCurrentPage>
              Create Stock Group
            </BreadcrumbLink>
          </BreadcrumbItem>
        </Breadcrumb>
      </HStack>

      {/* Form */}
      <Box as="form" onSubmit={handleSubmit}>
        <VStack spacing={4} align="stretch">

          <Text fontSize="16px" fontWeight="500" color="var(--chakra-colors-dktx-h45464e)">
            Create Stock Group
          </Text>

          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>

            <FormControl isRequired>
              <FormLabel>Name</FormLabel>
              <Input
                name="name"
                value={formData.name}
                onChange={handleChange}
                placeholder="Enter stock group name"
              />
            </FormControl>

            <FormControl isRequired>
              <FormLabel>Under</FormLabel>
              <Select
                name="parent_id"
                value={formData.parent_id}
                onChange={handleChange}
                placeholder="Select Stock Group"
              >
                <option value="null">Primary</option>
              </Select>
            </FormControl>

            <Checkbox
              isChecked={!!formData.hide_from_marketing}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  hide_from_marketing: e.target.checked ? 1 : 0,
                }))
              }
            >
              Hide from Marketing employees
            </Checkbox>

          </SimpleGrid>

          <Box textAlign="right">
            <Button className="submit_btn"
              type="submit" bg='blue.700'
              isLoading={loading}
            >
              Create Stock Group
            </Button>
          </Box>

        </VStack>
      </Box>
    </Box>
  );
};

export default CreateStockGroup;