import axios from 'axios';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

export const fetchRandomQuote = async () => {
  try {
    const response = await axios.get(`${API_URL}/quotes/random`);
    return response.data;
  } catch (error) {
    throw new Error(error.response?.data?.error || 'Impossible de charger la citation');
  }
};

export const fetchAllQuotes = async () => {
  try {
    const response = await axios.get(`${API_URL}/quotes`);
    return response.data;
  } catch (error) {
    throw new Error(error.response?.data?.error || 'Impossible de charger les citations');
  }
};

export const fetchQuoteById = async (id) => {
  try {
    const response = await axios.get(`${API_URL}/quotes/${id}`);
    return response.data;
  } catch (error) {
    throw new Error(error.response?.data?.error || 'Impossible de charger la citation');
  }
};
