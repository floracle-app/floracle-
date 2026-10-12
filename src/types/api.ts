export type Climate = {
  winterSolarAvgMmol: number;
  summerSolarAvgMmol: number;
  minTempCelsius: number;
  maxTempCelsius: number;
};

export type User = {
  id: string; // UUID string
  firstName: string;
  lastName: string;
  email: string;
  climate: Climate;
};

export type SignupRequest = {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  zipcode: string; // lowercase, matches the backend
};

export type LoginRequest = {
  email: string;
  password: string;
};
