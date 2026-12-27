import { photoSuppliers } from './photos.ts'

/** Who made the photos. Esri's terms require naming them, and the list changes. */
class Suppliers {
  names = $state(
    'Source: Esri, Vantor, GeoEye, Earthstar Geographics, CNES/Airbus DS, USDA, USGS, AeroGRID, IGN, and the GIS User Community',
  )

  /** Asks Esri for the current list. */
  async refresh() {
    try {
      this.names = (await photoSuppliers()) || this.names
    } catch {
      // Keep the list above.
    }
  }
}

export const suppliers = new Suppliers()
