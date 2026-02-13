/**
 * GST Calculation Utility
 * Handles Indian GST compliance logic for intra-state and inter-state transactions
 */

/**
 * Calculate GST for a single line item
 * @param {number} unitPrice - Selling price per unit
 * @param {number} quantity - Number of units
 * @param {number} discountPercentage - Discount percentage on the item
 * @param {number} gstRate - GST rate for the item (e.g., 5, 12, 18, 28)
 * @returns {object} Line item calculation breakdown
 */
const calculateLineItem = (unitPrice, quantity, discountPercentage = 0, gstRate = 18) => {
    // Step 1: Calculate discount
    const discountAmount = (unitPrice * discountPercentage) / 100;
    const priceAfterDiscount = unitPrice - discountAmount;

    // Step 2: Calculate line subtotal (taxable amount)
    const lineSubtotal = priceAfterDiscount * quantity;

    // Step 3: Calculate GST on the taxable amount
    const gstAmount = (lineSubtotal * gstRate) / 100;

    // Step 4: Calculate total including GST
    const lineTotal = lineSubtotal + gstAmount;

    return {
        unitPrice: round2(unitPrice),
        priceAfterDiscount: round2(priceAfterDiscount),
        discountPercentage: round2(discountPercentage),
        discountAmount: round2(discountAmount * quantity),
        taxableAmount: round2(lineSubtotal),
        gstRate: round2(gstRate),
        gstAmount: round2(gstAmount),
        lineTotal: round2(lineTotal),
        quantity,
    };
};

/**
 * Calculate complete transaction GST breakdown
 * @param {Array} items - Array of cart items with unitPrice, quantity, discountPercentage, gstRate
 * @param {string} customerState - Customer's state code
 * @param {string} businessState - Business's state code
 * @param {number} cartDiscountPercentage - Additional discount on cart total
 * @returns {object} Complete transaction calculation
 */
const calculateTransaction = (items, customerState, businessState, cartDiscountPercentage = 0) => {
    // Calculate each line item
    const lineItems = items.map((item) =>
        calculateLineItem(item.unitPrice, item.quantity, item.discountPercentage, item.gstRate)
    );

    // Cart subtotal = sum of all taxable amounts
    const cartSubtotal = lineItems.reduce((sum, item) => sum + item.taxableAmount, 0);

    // Additional cart-level discount
    const additionalDiscount = (cartSubtotal * cartDiscountPercentage) / 100;
    const taxableAmount = cartSubtotal - additionalDiscount;

    // Total GST = sum of all line item GST amounts
    const totalGst = lineItems.reduce((sum, item) => sum + item.gstAmount, 0);

    // Determine GST split based on state comparison
    const isIntraState = customerState === businessState || !customerState;
    let cgstAmount = 0;
    let sgstAmount = 0;
    let igstAmount = 0;

    if (isIntraState) {
        cgstAmount = totalGst / 2;
        sgstAmount = totalGst / 2;
    } else {
        igstAmount = totalGst;
    }

    // Grand total
    const grandTotal = taxableAmount + totalGst;

    return {
        lineItems,
        subtotal: round2(cartSubtotal),
        discountAmount: round2(additionalDiscount),
        taxableAmount: round2(taxableAmount),
        cgstAmount: round2(cgstAmount),
        sgstAmount: round2(sgstAmount),
        igstAmount: round2(igstAmount),
        totalGst: round2(totalGst),
        totalAmount: round2(grandTotal),
        isIntraState,
    };
};

/**
 * Round to 2 decimal places
 */
const round2 = (num) => {
    return Math.round((num + Number.EPSILON) * 100) / 100;
};

module.exports = {
    calculateLineItem,
    calculateTransaction,
    round2,
};
