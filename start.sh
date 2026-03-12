#!/bin/bash
set -e

echo "🦞 LobsterHub - Starting all services..."
echo ""

cleanup() {
    echo ""
    echo "🛑 Shutting down..."
    kill $RELAY_PID $NEXT_PID 2>/dev/null
    exit 0
}
trap cleanup SIGINT SIGTERM

echo "1/2 Starting Relay Server (WS :3002, HTTP :3003)..."
npx tsx relay/server.ts &
RELAY_PID=$!
sleep 1

echo "2/2 Starting Next.js (HTTP :3001)..."
npx next dev --port 3001 &
NEXT_PID=$!
sleep 2

echo ""
echo "🦞 All services running!"
echo "   Web UI:    http://localhost:3001"
echo "   Relay WS:  ws://localhost:3002"
echo "   Relay API: http://localhost:3003"
echo ""
echo "Press Ctrl+C to stop all services"
echo ""

wait
