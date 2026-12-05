import { mountConverter } from "./converter";
import "./style.css";

const root = document.getElementById("converter");
if (root) mountConverter(root);
