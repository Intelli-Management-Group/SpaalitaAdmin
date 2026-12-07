import requests, { getErrorMessage } from './api';

const API_BASE = '/seo/admin/pages';

export const getAllSeoPages = async (searchTerm = '') => {
  try {
    const url = searchTerm
      ? `${API_BASE}?search=${encodeURIComponent(searchTerm)}`
      : API_BASE;
    return await requests.get(url);
  } catch (error) {
    return { success: false, error: getErrorMessage(error, 'Failed to fetch SEO pages') };
  }
};

export const getSeoPageById = async (id) => {
  try {
    return await requests.get(`${API_BASE}/${id}`);
  } catch (error) {
    return { success: false, error: getErrorMessage(error, 'Failed to fetch SEO page') };
  }
};

export const createSeoPage = async (data) => {
  try {
    return await requests.post(API_BASE, data);
  } catch (error) {
    return { success: false, error: getErrorMessage(error, 'Failed to create SEO page'), message: error?.response?.data?.message };
  }
};

export const updateSeoPage = async (id, data) => {
  try {
    return await requests.put(`${API_BASE}/${id}`, data);
  } catch (error) {
    return { success: false, error: getErrorMessage(error, 'Failed to update SEO page'), message: error?.response?.data?.message };
  }
};

export const deleteSeoPage = async (id) => {
  try {
    return await requests.delete(`${API_BASE}/${id}`);
  } catch (error) {
    return { success: false, error: getErrorMessage(error, 'Failed to delete SEO page') };
  }
};
