import type { Metadata } from "next";
import Estimator from "./Estimator";
export const metadata: Metadata = { title: "Estimate · Cushion" };
export default function Page() { return <Estimator />; }
