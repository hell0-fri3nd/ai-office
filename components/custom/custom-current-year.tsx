import { cacheLife } from 'next/cache';

const CustomCurrentYear = async () => {
  'use cache';
  cacheLife('days');

  return <>{new Date().getFullYear()}</>;
};

export default CustomCurrentYear;
