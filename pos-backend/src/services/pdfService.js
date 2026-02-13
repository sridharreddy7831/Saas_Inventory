/**
 * PDF Invoice Generation Service
 * Uses PDFKit to generate professional invoices
 */
const PDFDocument = require('pdfkit');

/**
 * Generate a PDF invoice
 * @param {object} transaction - Transaction data with items and customer info
 * @param {object} business - Business settings
 * @returns {Buffer} PDF buffer
 */
const generateInvoicePDF = (transaction, business) => {
    return new Promise((resolve, reject) => {
        try {
            const doc = new PDFDocument({ size: 'A4', margin: 50 });
            const buffers = [];

            doc.on('data', (chunk) => buffers.push(chunk));
            doc.on('end', () => resolve(Buffer.concat(buffers)));

            // Header
            doc.fontSize(20).font('Helvetica-Bold').text(business.shop_name, { align: 'center' });
            doc.fontSize(10).font('Helvetica').text(business.shop_address, { align: 'center' });
            if (business.phone) doc.text(`Phone: ${business.phone}`, { align: 'center' });
            if (business.email) doc.text(`Email: ${business.email}`, { align: 'center' });
            doc.text(`GSTIN: ${business.gst_number}`, { align: 'center' });

            doc.moveDown();
            doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke();
            doc.moveDown();

            // Invoice Title
            doc.fontSize(16).font('Helvetica-Bold').text('TAX INVOICE', { align: 'center' });
            doc.moveDown(0.5);

            // Invoice Details
            const detailsY = doc.y;
            doc.fontSize(10).font('Helvetica');
            doc.text(`Invoice No: ${transaction.invoice_number}`, 50, detailsY);
            doc.text(`Date: ${new Date(transaction.transaction_date || transaction.created_at).toLocaleDateString('en-IN')}`, 350, detailsY);

            doc.moveDown();

            // Customer Details
            if (transaction.customer) {
                doc.font('Helvetica-Bold').text('Bill To:', 50);
                doc.font('Helvetica');
                doc.text(`Name: ${transaction.customer.full_name}`);
                if (transaction.customer.phone) doc.text(`Phone: ${transaction.customer.phone}`);
                if (transaction.customer.address) doc.text(`Address: ${transaction.customer.address}`);
                if (transaction.customer.state) doc.text(`State: ${transaction.customer.state}`);
            }

            doc.moveDown();
            doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke();
            doc.moveDown(0.5);

            // Table Header
            const tableTop = doc.y;
            const tableHeaders = ['#', 'Item', 'HSN', 'Qty', 'Price', 'Disc%', 'GST%', 'Total'];
            const colWidths = [25, 140, 50, 35, 65, 45, 45, 70];
            let xPos = 50;

            doc.font('Helvetica-Bold').fontSize(9);
            tableHeaders.forEach((header, i) => {
                doc.text(header, xPos, tableTop, { width: colWidths[i], align: i > 2 ? 'right' : 'left' });
                xPos += colWidths[i] + 5;
            });

            doc.moveTo(50, tableTop + 15).lineTo(545, tableTop + 15).stroke();

            // Table Rows
            let rowY = tableTop + 20;
            doc.font('Helvetica').fontSize(9);

            if (transaction.items && transaction.items.length > 0) {
                transaction.items.forEach((item, index) => {
                    if (rowY > 700) {
                        doc.addPage();
                        rowY = 50;
                    }

                    xPos = 50;
                    const rowData = [
                        String(index + 1),
                        item.item_name,
                        item.hsn_code || '-',
                        String(item.quantity),
                        `₹${parseFloat(item.unit_price).toFixed(2)}`,
                        `${parseFloat(item.discount_percentage).toFixed(1)}`,
                        `${parseFloat(item.gst_rate).toFixed(1)}`,
                        `₹${parseFloat(item.line_total).toFixed(2)}`,
                    ];

                    rowData.forEach((data, i) => {
                        doc.text(data, xPos, rowY, { width: colWidths[i], align: i > 2 ? 'right' : 'left' });
                        xPos += colWidths[i] + 5;
                    });

                    rowY += 18;
                });
            }

            doc.moveTo(50, rowY).lineTo(545, rowY).stroke();
            rowY += 10;

            // Totals
            const totalsX = 380;
            doc.font('Helvetica').fontSize(10);

            const addTotalLine = (label, value, bold = false) => {
                if (bold) doc.font('Helvetica-Bold');
                else doc.font('Helvetica');
                doc.text(label, totalsX, rowY);
                doc.text(`₹${parseFloat(value).toFixed(2)}`, 475, rowY, { width: 70, align: 'right' });
                rowY += 18;
            };

            addTotalLine('Subtotal:', transaction.subtotal);
            if (parseFloat(transaction.discount_amount) > 0) {
                addTotalLine('Discount:', transaction.discount_amount);
            }
            addTotalLine('Taxable Amount:', transaction.taxable_amount);

            if (parseFloat(transaction.cgst_amount) > 0) {
                addTotalLine('CGST:', transaction.cgst_amount);
                addTotalLine('SGST:', transaction.sgst_amount);
            }
            if (parseFloat(transaction.igst_amount) > 0) {
                addTotalLine('IGST:', transaction.igst_amount);
            }

            doc.moveTo(totalsX, rowY).lineTo(545, rowY).stroke();
            rowY += 5;
            addTotalLine('GRAND TOTAL:', transaction.total_amount, true);

            // Payment Info
            doc.moveDown(2);
            doc.font('Helvetica').fontSize(10);
            doc.text(`Payment Method: ${(transaction.payment_method || '').toUpperCase()}`, 50);
            doc.text(`Payment Status: ${(transaction.payment_status || '').toUpperCase()}`);

            // Footer
            doc.moveDown(3);
            doc.fontSize(9).text('Thank you for your business!', { align: 'center' });
            doc.text('This is a computer-generated invoice.', { align: 'center' });

            doc.end();
        } catch (error) {
            reject(error);
        }
    });
};

module.exports = { generateInvoicePDF };
