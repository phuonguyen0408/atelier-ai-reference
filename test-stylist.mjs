/**
 * Quick test for Stylist API
 * Usage: node test-stylist.mjs
 */

const API_BASE = 'http://localhost:3000';

async function testStylist() {
  console.log('🧪 Testing Stylist API...\n');

  // Test 1: Health check
  console.log('1️⃣  Health check:');
  try {
    const healthRes = await fetch(`${API_BASE}/api/health`);
    const health = await healthRes.json();
    console.log('   Status:', healthRes.status);
    console.log('   Response:', health);
    console.log('   ✅ OK\n');
  } catch (error) {
    console.error('   ❌ Error:', error.message, '\n');
    return;
  }

  // Test 2: Local Stylist (Demo mode - no Gemini API key)
  console.log('2️⃣  Local Stylist (Demo Mode):');
  try {
    const request = {
      need: 'Tôi muốn phối đồ đi làm tối giản',
      history: [],
      consent: false, // No Gemini consent
      budget: null,
      height: null,
      weight: null,
      style: '',
      color: '',
      size: 'M',
    };

    const stylistRes = await fetch(`${API_BASE}/api/stylist`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(request),
    });

    const result = await stylistRes.json();
    console.log('   Status:', stylistRes.status);
    console.log('   Mode:', result.mode);
    console.log('   Message:', result.message);
    console.log('   Picks count:', result.picks?.length ?? 0);
    if (result.picks?.length > 0) {
      result.picks.forEach((pick, i) => {
        console.log(`     ${i + 1}. ID: ${pick.id}, Reason: ${pick.reason}`);
      });
    }
    console.log('   ✅ OK\n');
  } catch (error) {
    console.error('   ❌ Error:', error.message, '\n');
  }

  // Test 3: With budget
  console.log('3️⃣  Stylist with budget constraint:');
  try {
    const request = {
      need: 'Tôi cần bộ đi hẹn hò dưới 2 triệu',
      history: [],
      consent: false,
      budget: 2000000,
      height: 165,
      weight: 55,
      style: '',
      color: 'vàng',
      size: 'M',
    };

    const stylistRes = await fetch(`${API_BASE}/api/stylist`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(request),
    });

    const result = await stylistRes.json();
    console.log('   Status:', stylistRes.status);
    console.log('   Mode:', result.mode);
    console.log('   Message:', result.message);
    console.log('   Picks count:', result.picks?.length ?? 0);
    if (result.picks?.length > 0) {
      result.picks.forEach((pick, i) => {
        console.log(`     ${i + 1}. ID: ${pick.id}, Reason: ${pick.reason}`);
      });
    }
    console.log('   ✅ OK\n');
  } catch (error) {
    console.error('   ❌ Error:', error.message, '\n');
  }

  console.log('✅ All tests completed!');
  console.log('\n📝 Next steps:');
  console.log('  1. Open http://localhost:3000');
  console.log('  2. Click "AI Stylist" in navigation');
  console.log('  3. Enter a request (e.g., "Tôi muốn phối đồ đi làm")');
  console.log('  4. See recommendations appear! ✨');
}

testStylist().catch(console.error);
