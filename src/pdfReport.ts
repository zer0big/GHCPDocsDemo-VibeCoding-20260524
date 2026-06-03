import html2canvas from 'html2canvas'
import { jsPDF } from 'jspdf'

export const exportElementToPdf = async (
  element: HTMLElement,
  fileName: string,
) => {
  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    backgroundColor: '#ffffff',
  })

  const imageData = canvas.toDataURL('image/png')
  const pdf = new jsPDF('p', 'mm', 'a4')
  const pageWidth = pdf.internal.pageSize.getWidth()
  const pageHeight = pdf.internal.pageSize.getHeight()
  const margin = 10
  const usableWidth = pageWidth - margin * 2
  const imageHeight = (canvas.height * usableWidth) / canvas.width

  let renderedHeight = imageHeight
  let currentOffset = 0

  pdf.addImage(imageData, 'PNG', margin, margin, usableWidth, imageHeight)
  renderedHeight -= pageHeight - margin * 2

  while (renderedHeight > 0) {
    currentOffset += pageHeight - margin * 2
    pdf.addPage()
    pdf.addImage(imageData, 'PNG', margin, margin - currentOffset, usableWidth, imageHeight)
    renderedHeight -= pageHeight - margin * 2
  }

  pdf.save(fileName)
}