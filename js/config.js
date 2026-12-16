/* =========================================================
   Shrikara SFX · site settings
   Edit this file to change contacts, the map or the form.
   ========================================================= */
window.SHRIKARA = {
  brandName: "Shrikara SFX",

  /* Booking contacts. Numbers are 10-digit Indian mobiles (no +91).
     The enquiry form lets the customer choose between these.
     To send every enquiry to one person, keep just that one entry:
     the choice then disappears and the form goes straight to them. */
  contacts: [
    { name: "Deep Mandloi", phone: "9424322742" }
  ],

  /* Google Maps link used by every "Get Directions" button. */
  mapsLink: "https://maps.app.goo.gl/f7ZaNCcKiXKC3LrHA",

  /* Optional: paste the src="..." value from Google Maps
     (Share → Embed a map → Copy HTML) to show a live map.
     Leave empty to show the location card instead. */
  mapEmbedSrc: "",

  /* Optional budget ranges for the enquiry form.
     Leave the list empty to hide the budget field.
     Example: ["Under ₹25,000", "₹25,000 – ₹50,000", "₹50,000 – ₹1,00,000", "Above ₹1,00,000"] */
  budgetRanges: [],

  instagram: "https://www.instagram.com/shrikara_sfx/",

  /* Reviews (Firebase). Paste the web app config from the Firebase console
     (Project settings → Your apps → Web app → Config). Until apiKey and
     projectId are filled in, the reviews section stays hidden.
     adminEmails: the Google accounts allowed to approve reviews on /admin
     (must match the email in firestore.rules). */
  reviews: {
    firebase: {
      apiKey: "",
      authDomain: "",
      projectId: "",
      appId: ""
    },
    adminEmails: []
  }
};
