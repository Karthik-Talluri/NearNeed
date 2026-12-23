export const INDIAN_STATES_AND_UTS = [
  // States (28)
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  // Union Territories (8)
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
] as const;

export interface IndianLocationOption {
  label: string;
  area?: string;
  city: string;
  district?: string;
  state: string;
  zipCode?: string;
  address: string;
  lat: number;
  lng: number;
}

// Representative cities across all 28 Indian States & 8 Union Territories
// Used for quick selection and fallback when external Nominatim geocoding is offline.
export const INDIAN_CITIES_DIRECTORY: IndianLocationOption[] = [
  { label: 'Chennai, Tamil Nadu', city: 'Chennai', state: 'Tamil Nadu', address: 'Chennai, Tamil Nadu', lat: 13.0827, lng: 80.2707 },
  { label: 'Coimbatore, Tamil Nadu', city: 'Coimbatore', state: 'Tamil Nadu', address: 'Coimbatore, Tamil Nadu', lat: 11.0168, lng: 76.9558 },
  { label: 'Madurai, Tamil Nadu', city: 'Madurai', state: 'Tamil Nadu', address: 'Madurai, Tamil Nadu', lat: 9.9252, lng: 78.1198 },
  { label: 'Bengaluru, Karnataka', city: 'Bengaluru', state: 'Karnataka', address: 'Bengaluru, Karnataka', lat: 12.9716, lng: 77.5946 },
  { label: 'Mysuru, Karnataka', city: 'Mysuru', state: 'Karnataka', address: 'Mysuru, Karnataka', lat: 12.2958, lng: 76.6394 },
  { label: 'Hyderabad, Telangana', city: 'Hyderabad', state: 'Telangana', address: 'Hyderabad, Telangana', lat: 17.385, lng: 78.4867 },
  { label: 'Warangal, Telangana', city: 'Warangal', state: 'Telangana', address: 'Warangal, Telangana', lat: 17.9689, lng: 79.5941 },
  { label: 'Vijayawada, Andhra Pradesh', city: 'Vijayawada', state: 'Andhra Pradesh', address: 'Vijayawada, Andhra Pradesh', lat: 16.5062, lng: 80.648 },
  { label: 'Visakhapatnam, Andhra Pradesh', city: 'Visakhapatnam', state: 'Andhra Pradesh', address: 'Visakhapatnam, Andhra Pradesh', lat: 17.6868, lng: 83.2185 },
  { label: 'Tirupati, Andhra Pradesh', city: 'Tirupati', state: 'Andhra Pradesh', address: 'Tirupati, Andhra Pradesh', lat: 13.6288, lng: 79.4192 },
  { label: 'Mumbai, Maharashtra', city: 'Mumbai', state: 'Maharashtra', address: 'Mumbai, Maharashtra', lat: 19.076, lng: 72.8777 },
  { label: 'Pune, Maharashtra', city: 'Pune', state: 'Maharashtra', address: 'Pune, Maharashtra', lat: 18.5204, lng: 73.8567 },
  { label: 'Nagpur, Maharashtra', city: 'Nagpur', state: 'Maharashtra', address: 'Nagpur, Maharashtra', lat: 21.1458, lng: 79.0882 },
  { label: 'New Delhi, Delhi', city: 'New Delhi', state: 'Delhi', address: 'New Delhi, Delhi', lat: 28.6139, lng: 77.209 },
  { label: 'Kolkata, West Bengal', city: 'Kolkata', state: 'West Bengal', address: 'Kolkata, West Bengal', lat: 22.5726, lng: 88.3639 },
  { label: 'Kochi, Kerala', city: 'Kochi', state: 'Kerala', address: 'Kochi, Kerala', lat: 9.9312, lng: 76.2673 },
  { label: 'Thiruvananthapuram, Kerala', city: 'Thiruvananthapuram', state: 'Kerala', address: 'Thiruvananthapuram, Kerala', lat: 8.5241, lng: 76.9366 },
  { label: 'Jaipur, Rajasthan', city: 'Jaipur', state: 'Rajasthan', address: 'Jaipur, Rajasthan', lat: 26.9124, lng: 75.7873 },
  { label: 'Ahmedabad, Gujarat', city: 'Ahmedabad', state: 'Gujarat', address: 'Ahmedabad, Gujarat', lat: 23.0225, lng: 72.5714 },
  { label: 'Surat, Gujarat', city: 'Surat', state: 'Gujarat', address: 'Surat, Gujarat', lat: 21.1702, lng: 72.8311 },
  { label: 'Lucknow, Uttar Pradesh', city: 'Lucknow', state: 'Uttar Pradesh', address: 'Lucknow, Uttar Pradesh', lat: 26.8467, lng: 80.9462 },
  { label: 'Noida, Uttar Pradesh', city: 'Noida', state: 'Uttar Pradesh', address: 'Noida, Uttar Pradesh', lat: 28.5355, lng: 77.391 },
  { label: 'Bhopal, Madhya Pradesh', city: 'Bhopal', state: 'Madhya Pradesh', address: 'Bhopal, Madhya Pradesh', lat: 23.2599, lng: 77.4126 },
  { label: 'Indore, Madhya Pradesh', city: 'Indore', state: 'Madhya Pradesh', address: 'Indore, Madhya Pradesh', lat: 22.7196, lng: 75.8577 },
  { label: 'Chandigarh, Chandigarh', city: 'Chandigarh', state: 'Chandigarh', address: 'Chandigarh', lat: 30.7333, lng: 76.7794 },
  { label: 'Guwahati, Assam', city: 'Guwahati', state: 'Assam', address: 'Guwahati, Assam', lat: 26.1445, lng: 91.7362 },
  { label: 'Patna, Bihar', city: 'Patna', state: 'Bihar', address: 'Patna, Bihar', lat: 25.5941, lng: 85.1376 },
  { label: 'Bhubaneswar, Odisha', city: 'Bhubaneswar', state: 'Odisha', address: 'Bhubaneswar, Odisha', lat: 20.2961, lng: 85.8245 },
  { label: 'Ranchi, Jharkhand', city: 'Ranchi', state: 'Jharkhand', address: 'Ranchi, Jharkhand', lat: 23.3441, lng: 85.3096 },
  { label: 'Raipur, Chhattisgarh', city: 'Raipur', state: 'Chhattisgarh', address: 'Raipur, Chhattisgarh', lat: 21.2514, lng: 81.6296 },
  { label: 'Panaji, Goa', city: 'Panaji', state: 'Goa', address: 'Panaji, Goa', lat: 15.4909, lng: 73.8278 },
  { label: 'Gurugram, Haryana', city: 'Gurugram', state: 'Haryana', address: 'Gurugram, Haryana', lat: 28.4595, lng: 77.0266 },
  { label: 'Shimla, Himachal Pradesh', city: 'Shimla', state: 'Himachal Pradesh', address: 'Shimla, Himachal Pradesh', lat: 31.1048, lng: 77.1734 },
  { label: 'Amritsar, Punjab', city: 'Amritsar', state: 'Punjab', address: 'Amritsar, Punjab', lat: 31.634, lng: 74.8723 },
  { label: 'Dehradun, Uttarakhand', city: 'Dehradun', state: 'Uttarakhand', address: 'Dehradun, Uttarakhand', lat: 30.3165, lng: 78.0322 },
  { label: 'Itanagar, Arunachal Pradesh', city: 'Itanagar', state: 'Arunachal Pradesh', address: 'Itanagar, Arunachal Pradesh', lat: 27.0844, lng: 93.6053 },
  { label: 'Imphal, Manipur', city: 'Imphal', state: 'Manipur', address: 'Imphal, Manipur', lat: 24.817, lng: 93.9368 },
  { label: 'Shillong, Meghalaya', city: 'Shillong', state: 'Meghalaya', address: 'Shillong, Meghalaya', lat: 25.5788, lng: 91.8933 },
  { label: 'Aizawl, Mizoram', city: 'Aizawl', state: 'Mizoram', address: 'Aizawl, Mizoram', lat: 23.7271, lng: 92.7176 },
  { label: 'Kohima, Nagaland', city: 'Kohima', state: 'Nagaland', address: 'Kohima, Nagaland', lat: 25.6751, lng: 94.1086 },
  { label: 'Gangtok, Sikkim', city: 'Gangtok', state: 'Sikkim', address: 'Gangtok, Sikkim', lat: 27.3389, lng: 88.6065 },
  { label: 'Agartala, Tripura', city: 'Agartala', state: 'Tripura', address: 'Agartala, Tripura', lat: 23.8315, lng: 91.2868 },
  { label: 'Port Blair, Andaman and Nicobar Islands', city: 'Port Blair', state: 'Andaman and Nicobar Islands', address: 'Port Blair, Andaman and Nicobar Islands', lat: 11.6234, lng: 92.7265 },
  { label: 'Daman, Dadra and Nagar Haveli and Daman and Diu', city: 'Daman', state: 'Dadra and Nagar Haveli and Daman and Diu', address: 'Daman', lat: 20.3974, lng: 72.8328 },
  { label: 'Srinagar, Jammu and Kashmir', city: 'Srinagar', state: 'Jammu and Kashmir', address: 'Srinagar, Jammu and Kashmir', lat: 34.0837, lng: 74.7973 },
  { label: 'Leh, Ladakh', city: 'Leh', state: 'Ladakh', address: 'Leh, Ladakh', lat: 34.1526, lng: 77.5771 },
  { label: 'Kavaratti, Lakshadweep', city: 'Kavaratti', state: 'Lakshadweep', address: 'Kavaratti, Lakshadweep', lat: 10.5593, lng: 72.6358 },
  { label: 'Puducherry, Puducherry', city: 'Puducherry', state: 'Puducherry', address: 'Puducherry', lat: 11.9416, lng: 79.8083 },
];

export const POPULAR_INDIAN_LOCATIONS = INDIAN_CITIES_DIRECTORY.slice(0, 8);

export function isValidIndianPinCode(pin: string): boolean {
  return /^[1-9][0-9]{5}$/.test(pin.trim());
}
