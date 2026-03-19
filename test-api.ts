
import fetch from 'node-fetch';

async function test() {
  try {
    const response = await fetch('http://localhost:3000/api/enhancePrompt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: 'Um app de lista de tarefas simples' })
    });

    const data: any = await response.json();
    if (response.ok) {
      console.log('SUCCESS: Claude API is working!');
      console.log('Sample output length:', data.text.length);
    } else {
      console.error('FAILURE: Claude API returned an error:');
      console.error(JSON.stringify(data, null, 2));
    }
  } catch (error) {
    console.error('ERROR: Failed to connect to local server:', error);
  }
}

test();
