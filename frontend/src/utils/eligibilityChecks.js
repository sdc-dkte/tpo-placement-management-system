// Keep failures local to a card and limit requests to the existing single-drive API.
export async function checkEligibility(ids, fetchEligibility, publish, isActive = () => true) {
  for (let offset = 0; offset < ids.length && isActive(); offset += 5) {
    await Promise.all(ids.slice(offset, offset + 5).map(async id => {
      let result;
      try {
        const response = await fetchEligibility(id);
        if (!response.data || typeof response.data.isEligible !== "boolean") throw new Error("Eligibility response was incomplete.");
        result = { status: "success", data: response.data };
      } catch (error) {
        result = { status: "error", error: error.message || "Could not check eligibility." };
      }
      if (isActive()) publish(id, result);
    }));
  }
}
