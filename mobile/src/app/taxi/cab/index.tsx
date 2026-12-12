import { Redirect } from 'expo-router';

/** The website's /cab pages are mock-ups with no booking API; send riders to the real flows. */
export default function CabHome() {
  return <Redirect href="/taxi" />;
}
