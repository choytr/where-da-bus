/** Metro turns an imported file into a number that native code can open. */
declare module "*.db" {
  const assetId: number
  export default assetId
}
