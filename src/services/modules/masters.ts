import { apiService } from "../api/api.config";
import { API_ENDPOINTS } from "../api/endpoints";

export const normalizeMasterData = <T>(response: any): T[] => {
  return response?.data?.content || response?.data || response || [];
};

export const masterService = {
  /** The items of an insurance master, such as "fuel-type". */
  async getInsuranceMaster(master: string, params?: Record<string, unknown>) {
    return apiService.get(API_ENDPOINTS.INSURANCE.MASTER_LIST(master), { params });
  },

  async getCoverageConfigurations(params?: Record<string, unknown>) {
    return apiService.get(API_ENDPOINTS.INSURANCE.COVERAGE_CONFIGURATION, { params });
  },

  async updateCoverageConfiguration(id: number, data: object) {
    return apiService.put(API_ENDPOINTS.INSURANCE.COVERAGE_CONFIGURATION_BY_ID(id), data);
  },

  async saveCoverageConfiguration(data: object) {
    return apiService.post(API_ENDPOINTS.INSURANCE.COVERAGE_CONFIGURATION, data);
  },

  async getCoverageCategories(coverageId: string, params?: Record<string, unknown>) {
    return apiService.get(API_ENDPOINTS.INSURANCE.COVERAGE_CATEGORY_ITEMS(coverageId), { params });
  },

  async getCoverageCategory(coverageId: string, itemId: string) {
    return apiService.get(API_ENDPOINTS.INSURANCE.COVERAGE_CATEGORY_ITEM(coverageId, itemId));
  },

  async updateCoverageCategory(
    coverageId: string,
    itemId: string,
    data: { id: string; name: string; code: string; active: boolean; coverageId: string },
  ) {
    return apiService.put(API_ENDPOINTS.INSURANCE.COVERAGE_CATEGORY_ITEM(coverageId, itemId), data);
  },

  async deleteCoverageCategory(coverageId: string, itemId: string) {
    return apiService.delete(API_ENDPOINTS.INSURANCE.COVERAGE_CATEGORY_ITEM(coverageId, itemId));
  },

  async createCoverageCategory(
    coverageId: string,
    data: { name: string; code: string; active: boolean; coverageId: string },
  ) {
    return apiService.post(API_ENDPOINTS.INSURANCE.COVERAGE_CATEGORY_ITEMS(coverageId), data);
  },

  async getCities(params?: Record<string, unknown>) {
    return apiService.get(API_ENDPOINTS.MASTER.GET_CITY, { params });
  },

  async getCountries(params?: any) {
    return apiService.get(API_ENDPOINTS.MASTER.GET_COUNTRY, { params });
  },

  async getActiveCountries(params?: any) {
    return apiService.get(API_ENDPOINTS.MASTER.GET_ACTIVE_COUNTRIES, { params });
  },

  async getPublicCountries() {
    return apiService.get(API_ENDPOINTS.PUBLIC.COUNTRIES);
  },

  async getStates(params?: any) {
    return apiService.get(API_ENDPOINTS.MASTER.GET_STATES, { params });
  },

  async getPublicStates(countryId?: string) {
    return apiService.get(API_ENDPOINTS.PUBLIC.STATES, {
      params: countryId ? { countryId } : undefined,
    });
  },

  async getIndustries(params?: any) {
    return apiService.get(API_ENDPOINTS.MASTER.GET_INDUSTRY, { params });
  },

  async getPublicIndustries() {
    return apiService.get(API_ENDPOINTS.PUBLIC.INDUSTRIES);
  },

  async getCurrencies(params?: any) {
    return apiService.get(API_ENDPOINTS.MASTER.GET_CURRENCIES, { params });
  },

  async getActiveCurrencies(params?: any) {
    return apiService.get(API_ENDPOINTS.MASTER.GET_ACTIVE_CURRENCIES, { params });
  },

  async getStatesByCountry(countryId: string) {
    return apiService.get(
      API_ENDPOINTS.MASTER.GET_STATES_BY_COUNTRY(countryId),
    );
  },

  async getCitiesByCountry(countryId: string) {
    return apiService.get(
      API_ENDPOINTS.MASTER.GET_CITIES_BY_COUNTRY(countryId),
    );
  },

  async getCitiesByState(stateId: string) {
    return apiService.get(API_ENDPOINTS.MASTER.GET_CITIES_BY_STATE(stateId));
  },
};
