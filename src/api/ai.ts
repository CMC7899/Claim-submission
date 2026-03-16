import { Hono } from 'hono'

const ai = new Hono()

// OCR using Google Vision API
ai.post('/ocr', async (c) => {
  const { imageBase64, apiKey } = await c.req.json()

  if (!apiKey) {
    return c.json({ error: 'Google AI API key is required' }, 400)
  }

  if (!imageBase64) {
    return c.json({ error: 'Image data is required' }, 400)
  }

  try {
    const visionUrl = `https://vision.googleapis.com/v1/images:annotate?key=${apiKey}`
    const base64Data = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64

    const requestBody = {
      requests: [
        {
          image: { content: base64Data },
          features: [
            { type: 'TEXT_DETECTION', maxResults: 1 },
            { type: 'DOCUMENT_TEXT_DETECTION', maxResults: 1 },
          ],
        },
      ],
    }

    const response = await fetch(visionUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody),
    })

    if (!response.ok) {
      const errText = await response.text()
      return c.json({ error: `Vision API error: ${response.status}`, details: errText }, 500)
    }

    const data = await response.json() as {
      responses: Array<{
        fullTextAnnotation?: { text: string }
        textAnnotations?: Array<{ description: string }>
        error?: { message: string }
      }>
    }

    const fullText = data.responses?.[0]?.fullTextAnnotation?.text
      || data.responses?.[0]?.textAnnotations?.[0]?.description
      || ''

    if (data.responses?.[0]?.error) {
      return c.json({ error: data.responses[0].error.message }, 500)
    }

    // Parse extracted text into structured invoice data
    const parsed = parseInvoiceText(fullText)

    return c.json({ success: true, rawText: fullText, parsed })
  } catch (err) {
    return c.json({ error: 'Failed to call Vision API', details: String(err) }, 500)
  }
})

// Speech-to-Text using Google Speech API
ai.post('/speech-to-text', async (c) => {
  const { audioBase64, mimeType, apiKey } = await c.req.json()

  if (!apiKey) {
    return c.json({ error: 'Google AI API key is required' }, 400)
  }

  if (!audioBase64) {
    return c.json({ error: 'Audio data is required' }, 400)
  }

  try {
    const speechUrl = `https://speech.googleapis.com/v1/speech:recognize?key=${apiKey}`
    const base64Data = audioBase64.includes(',') ? audioBase64.split(',')[1] : audioBase64

    // Determine encoding from mime type
    let encoding = 'WEBM_OPUS'
    let sampleRate = 48000
    if (mimeType?.includes('ogg')) { encoding = 'OGG_OPUS'; sampleRate = 48000 }
    else if (mimeType?.includes('mp4')) { encoding = 'MP3'; sampleRate = 44100 }
    else if (mimeType?.includes('wav')) { encoding = 'LINEAR16'; sampleRate = 44100 }
    else if (mimeType?.includes('mpeg') || mimeType?.includes('mp3')) { encoding = 'MP3'; sampleRate = 44100 }

    const requestBody = {
      config: {
        encoding,
        sampleRateHertz: sampleRate,
        languageCode: 'en-US',
        alternativeLanguageCodes: ['vi-VN'],
        enableAutomaticPunctuation: true,
        model: 'default',
      },
      audio: { content: base64Data },
    }

    const response = await fetch(speechUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody),
    })

    if (!response.ok) {
      const errText = await response.text()
      return c.json({ error: `Speech API error: ${response.status}`, details: errText }, 500)
    }

    const data = await response.json() as {
      results?: Array<{
        alternatives: Array<{ transcript: string; confidence: number }>
      }>
      error?: { message: string }
    }

    if (data.error) {
      return c.json({ error: data.error.message }, 500)
    }

    const transcript = data.results
      ?.map(r => r.alternatives[0]?.transcript)
      .filter(Boolean)
      .join(' ') || ''

    return c.json({ success: true, transcript })
  } catch (err) {
    return c.json({ error: 'Failed to call Speech API', details: String(err) }, 500)
  }
})

// Parse invoice text into structured data
function parseInvoiceText(text: string) {
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean)

  const invoiceData: {
    invoiceNumber: string
    date: string
    clinic: string
    doctor: string
    totalAmount: number
    items: { description: string; amount: number }[]
    rawLines: string[]
  } = {
    invoiceNumber: '',
    date: '',
    clinic: '',
    doctor: '',
    totalAmount: 0,
    items: [],
    rawLines: lines,
  }

  // Extract invoice number
  const invMatch = text.match(/(?:invoice|inv|receipt|rcpt)[^\d]*[#:]?\s*([A-Z0-9\-\/]+)/i)
  if (invMatch) invoiceData.invoiceNumber = invMatch[1]

  // Extract date
  const dateMatch = text.match(/(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4}|\d{4}[\/\-\.]\d{1,2}[\/\-\.]\d{1,2})/i)
  if (dateMatch) invoiceData.date = dateMatch[1]

  // Extract clinic name (usually first meaningful line)
  const clinicMatch = text.match(/(?:clinic|hospital|medical|health|center)[^\n]*/i)
  if (clinicMatch) invoiceData.clinic = clinicMatch[0].trim()

  // Extract doctor name
  const doctorMatch = text.match(/(?:dr\.?|doctor|physician)[^\n]*/i)
  if (doctorMatch) invoiceData.doctor = doctorMatch[0].trim()

  // Extract amounts
  const amountMatches = text.matchAll(/([A-Za-z\s]+)\s+[\$\¥\€£]?\s*(\d+(?:[,\.]\d{2})?)/g)
  for (const match of amountMatches) {
    const desc = match[1].trim()
    const amount = parseFloat(match[2].replace(',', '.'))
    if (amount > 0 && desc.length > 2 && !desc.toLowerCase().includes('total')) {
      invoiceData.items.push({ description: desc, amount })
    }
  }

  // Extract total
  const totalMatch = text.match(/total[^\d]*[\$\¥\€£]?\s*(\d+(?:[,\.]\d{2})?)/i)
  if (totalMatch) {
    invoiceData.totalAmount = parseFloat(totalMatch[1].replace(',', '.'))
  } else if (invoiceData.items.length > 0) {
    invoiceData.totalAmount = invoiceData.items.reduce((sum, item) => sum + item.amount, 0)
  }

  return invoiceData
}

export default ai
