import axiosClient from './Client'

export async function fetchConfigurations () {
  try {
    const response = await axiosClient.post(
      '/saleforce/api/v1/get-configurations'
    )
    return response.data
  } catch (error) {
    console.error('Error fetching configurations:', error)
    throw error
  }
}
