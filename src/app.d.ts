/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Loads the satellite photos. Without it, an older address is used, for trying things out only. */
  readonly VITE_ESRI_KEY?: string
}
