import requests, { getErrorMessage } from './api';

const BASE_URL = '/shipping';

export const getShippingSettings = async () => {
  try {
    return await requests.get(BASE_URL);
  } catch (error) {
    return { success: false, error: getErrorMessage(error, 'Failed to fetch shipping settings') };
  }
};

export const updateShippingSettings = async (flatRate) => {
  try {
    return await requests.put(BASE_URL, { flatRate });
  } catch (error) {
    return { success: false, error: getErrorMessage(error, 'Failed to update shipping rate') };
  }
};
