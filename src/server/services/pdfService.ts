import PDFDocument from 'pdfkit';
import type { Response } from 'express';

export interface InvoiceOrderData {
  orderNumber: string;
  createdAt: Date;
  orderType: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  deliveryAddress: string;
  subtotalInr: number;
  taxInr: number;
  deliveryFeeInr: number;
  discountInr: number;
  totalInr: number;
  couponCode: string | null;
  razorpayPaymentId?: string | null;
  items: {
    itemName: string;
    quantity: number;
    unitPriceInr: number;
    customizationDeltaInr: number;
    customizationsText: string | null;
    lineTotalInr: number;
  }[];
  restaurant: {
    name: string;
    hotelName: string;
    address: string;
    phone: string;
  };
}

export function streamOrderInvoicePdf(res: Response, order: InvoiceOrderData) {
  const doc = new PDFDocument({ margin: 48, size: 'A4' });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="WelcomCafe-Oceanic-Invoice-${order.orderNumber}.pdf"`
  );
  doc.pipe(res);

  // Header Banner
  doc.rect(0, 0, doc.page.width, 98).fill('#0B1D33');
  doc
    .fillColor('#FFFFFF')
    .fontSize(20)
    .font('Helvetica-Bold')
    .text(order.restaurant.name, 48, 28);
  doc
    .fillColor('#E2E8F0')
    .fontSize(10)
    .font('Helvetica')
    .text(`${order.restaurant.hotelName} · ${order.restaurant.address}`, 48, 54, {
      width: 360,
    });
  doc.text(`Tel: ${order.restaurant.phone}`, 48, 70);

  doc
    .fillColor('#C59B38')
    .fontSize(12)
    .font('Helvetica-Bold')
    .text('TAX INVOICE', 430, 32, { align: 'right' });
  doc
    .fillColor('#FFFFFF')
    .fontSize(10)
    .font('Helvetica')
    .text(`#${order.orderNumber}`, 430, 50, { align: 'right' });

  doc.moveDown(3);
  const startY = 122;

  // Customer & Order Metadata
  doc.fillColor('#0B1D33').font('Helvetica-Bold').fontSize(11).text('Billed To', 48, startY);
  doc
    .font('Helvetica')
    .fontSize(10)
    .fillColor('#334155')
    .text(order.customerName, 48, startY + 18)
    .text(order.customerPhone, 48, startY + 33)
    .text(order.customerEmail, 48, startY + 48)
    .text(order.deliveryAddress, 48, startY + 63, { width: 250 });

  doc.fillColor('#0B1D33').font('Helvetica-Bold').fontSize(11).text('Order Details', 340, startY);
  doc
    .font('Helvetica')
    .fontSize(10)
    .fillColor('#334155')
    .text(`Date: ${new Date(order.createdAt).toLocaleString('en-IN')}`, 340, startY + 18)
    .text(`Service: ${order.orderType.toUpperCase()}`, 340, startY + 33)
    .text(`Order Status: ${order.status}`, 340, startY + 48)
    .text(`Payment: ${order.paymentStatus.toUpperCase()} (${order.paymentMethod.toUpperCase()})`, 340, startY + 63);
  if (order.razorpayPaymentId) {
    doc.text(`Txn ID: ${order.razorpayPaymentId}`, 340, startY + 78);
  }

  // Items Table Header
  let y = 240;
  doc.rect(48, y, 499, 26).fill('#F1F5F9');
  doc
    .fillColor('#0B1D33')
    .font('Helvetica-Bold')
    .fontSize(9.5)
    .text('ITEM', 58, y + 8)
    .text('QTY', 330, y + 8, { width: 40, align: 'right' })
    .text('RATE (INR)', 380, y + 8, { width: 70, align: 'right' })
    .text('AMOUNT (INR)', 460, y + 8, { width: 78, align: 'right' });

  y += 34;

  for (const item of order.items) {
    if (y > 700) {
      doc.addPage();
      y = 54;
    }
    const rate = item.unitPriceInr + item.customizationDeltaInr;
    doc
      .fillColor('#0F172A')
      .font('Helvetica-Bold')
      .fontSize(10)
      .text(item.itemName, 58, y, { width: 260 });
    doc
      .font('Helvetica')
      .text(String(item.quantity), 330, y, { width: 40, align: 'right' })
      .text(`Rs. ${rate.toFixed(2)}`, 380, y, { width: 70, align: 'right' })
      .text(`Rs. ${item.lineTotalInr.toFixed(2)}`, 460, y, { width: 78, align: 'right' });

    if (item.customizationsText) {
      y += 14;
      doc
        .fillColor('#64748B')
        .fontSize(8.5)
        .text(item.customizationsText, 58, y, { width: 260 });
    }

    y += 22;
    doc.moveTo(48, y - 6).lineTo(547, y - 6).strokeColor('#E2E8F0').lineWidth(0.5).stroke();
  }

  // Summary Totals
  y += 12;
  const drawTotalRow = (label: string, val: string, bold = false) => {
    doc
      .fillColor(bold ? '#0B1D33' : '#475569')
      .font(bold ? 'Helvetica-Bold' : 'Helvetica')
      .fontSize(bold ? 11 : 10)
      .text(label, 340, y, { width: 110, align: 'right' })
      .text(val, 460, y, { width: 78, align: 'right' });
    y += bold ? 22 : 18;
  };

  drawTotalRow('Subtotal', `Rs. ${order.subtotalInr.toFixed(2)}`);
  drawTotalRow('Taxes (GST)', `Rs. ${order.taxInr.toFixed(2)}`);
  drawTotalRow('Delivery Charge', `Rs. ${order.deliveryFeeInr.toFixed(2)}`);
  if (order.discountInr > 0) {
    drawTotalRow(
      `Discount${order.couponCode ? ` (${order.couponCode})` : ''}`,
      `- Rs. ${order.discountInr.toFixed(2)}`
    );
  }
  doc.moveTo(340, y - 4).lineTo(547, y - 4).strokeColor('#0B1D33').lineWidth(1).stroke();
  y += 6;
  drawTotalRow('Total Payable', `Rs. ${order.totalInr.toFixed(2)}`, true);

  doc
    .fillColor('#64748B')
    .font('Helvetica')
    .fontSize(8.5)
    .text(
      'Thank you for dining with WelcomCafe Oceanic Restaurant at WelcomHotel Devee Grand Bay, Visakhapatnam.',
      48,
      760,
      { align: 'center', width: 499 }
    );

  doc.end();
}

export function streamAdminReportPdf(
  res: Response,
  report: {
    generatedAt: string;
    totalRevenueInr: number;
    totalOrders: number;
    completedOrders: number;
    averageOrderValueInr: number;
    topItems: { name: string; quantity: number; revenueInr: number }[];
    recentOrders: {
      orderNumber: string;
      customerName: string;
      status: string;
      paymentStatus: string;
      totalInr: number;
      createdAt: Date;
    }[];
  }
) {
  const doc = new PDFDocument({ margin: 48, size: 'A4' });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="WelcomCafe-Oceanic-Sales-Report.pdf"`
  );
  doc.pipe(res);

  doc.rect(0, 0, doc.page.width, 84).fill('#0B1D33');
  doc
    .fillColor('#FFFFFF')
    .font('Helvetica-Bold')
    .fontSize(18)
    .text('WelcomCafe Oceanic — Executive Sales Report', 48, 26);
  doc
    .fillColor('#CBD5E1')
    .font('Helvetica')
    .fontSize(10)
    .text(`Generated: ${report.generatedAt}`, 48, 52);

  let y = 110;
  doc.fillColor('#0B1D33').font('Helvetica-Bold').fontSize(12).text('Revenue & Order Summary', 48, y);
  y += 22;
  doc
    .font('Helvetica')
    .fontSize(10.5)
    .fillColor('#334155')
    .text(`Total Revenue: Rs. ${report.totalRevenueInr.toLocaleString('en-IN')}`, 48, y)
    .text(`Total Orders: ${report.totalOrders}`, 260, y);
  y += 18;
  doc
    .text(`Completed Orders: ${report.completedOrders}`, 48, y)
    .text(`Average Order Value: Rs. ${report.averageOrderValueInr.toFixed(0)}`, 260, y);

  y += 34;
  doc.fillColor('#0B1D33').font('Helvetica-Bold').fontSize(12).text('Popular Dishes', 48, y);
  y += 20;

  for (const item of report.topItems.slice(0, 10)) {
    doc
      .font('Helvetica')
      .fontSize(10)
      .fillColor('#1E293B')
      .text(item.name, 48, y, { width: 260 })
      .text(`${item.quantity} sold`, 320, y, { width: 80, align: 'right' })
      .text(`Rs. ${item.revenueInr.toLocaleString('en-IN')}`, 420, y, { width: 120, align: 'right' });
    y += 18;
  }

  y += 24;
  doc.fillColor('#0B1D33').font('Helvetica-Bold').fontSize(12).text('Recent Orders', 48, y);
  y += 20;
  for (const o of report.recentOrders.slice(0, 15)) {
    if (y > 740) {
      doc.addPage();
      y = 50;
    }
    doc
      .font('Helvetica')
      .fontSize(9.5)
      .fillColor('#334155')
      .text(o.orderNumber, 48, y, { width: 110 })
      .text(o.customerName, 165, y, { width: 130 })
      .text(o.status, 300, y, { width: 110 })
      .text(`Rs. ${o.totalInr}`, 430, y, { width: 110, align: 'right' });
    y += 17;
  }

  doc.end();
}
