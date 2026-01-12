# CLSP (Chialisp) Contracts

This folder contains the Chialisp contracts for MessageGame.

## Structure

```
clsp/
├── game_codes.clinc        # Constants (MAKE_MOVE, SLASH, etc.)
├── common.clinc            # Common helper functions
├── message_generate.clinc  # Game handlers (alice/bob drivers)
├── message_include.clsp    # Factory that exports the template
└── onchain/
    ├── a.clsp              # Validator A (Alice's first message)
    ├── b.clsp              # Validator B (Bob's response)
    └── c.clsp              # Validator C (Alice's final message)
```

## Game Flow (3 Moves)

```
Move A: Alice sends first message
    ├── Handler: message_alice_driver_a (my-turn)
    ├── Validator: validator_a
    └── Bob receives via: message_bob_driver_a (their-turn)

Move B: Bob sends response
    ├── Handler: message_bob_driver_b (my-turn)
    ├── Validator: validator_b
    └── Alice receives via: message_alice_driver_b (their-turn)

Move C: Alice sends final message
    ├── Handler: message_alice_driver_c (my-turn)
    ├── Validator: validator_c
    └── Bob receives via: message_bob_driver_c (their-turn)
    └── Game ends
```

## Handler Pattern

### my-turn handlers (when it's your turn to send)
Returns 9 elements:
```clsp
(list
    "handler_name"          ; [0] Name for debugging
    move_bytes              ; [1] The move to send
    my_validator            ; [2] Validates this move on-chain
    my_validator_hash       ; [3] Hash of validator
    their_validator         ; [4] Next validator
    their_validator_hash    ; [5] Hash of next validator
    max_move_size           ; [6] Max size of opponent's next move
    mover_share             ; [7] Split amount
    their_turn_handler      ; [8] Handler for opponent's response
)
```

### their-turn handlers (when receiving opponent's move)
Returns 4 elements:
```clsp
(list
    MAKE_MOVE               ; [0] MAKE_MOVE, SLASH, or ACCEPT
    readable_move           ; [1] Data to show in UI
    evidence                ; [2] Slash evidence (empty if valid)
    next_handler            ; [3] Next my-turn handler (optional)
)
```

## Compiling

```bash
# Install chia-dev-tools
pip install chia-dev-tools

# Compile (from project root)
cd clsp
cdv clsp build message_include.clsp
```

This generates:
- `message_include_message_factory.hex` - Factory contract
- `message_include_message_template.hex` - Template contract

## TypeScript Mapping

The handlers in `message_generate.clinc` map directly to methods in `MessageGame.ts`:

| CLSP Handler | TypeScript Method | When Called |
|--------------|-------------------|-------------|
| `message_alice_driver_a` | `message_alice_driver_a()` | Alice sends Move A |
| `message_alice_driver_b` | `message_alice_driver_b()` | Alice receives Move B |
| `message_alice_driver_c` | `message_alice_driver_c()` | Alice sends Move C |
| `message_bob_driver_a` | `message_bob_driver_a()` | Bob receives Move A |
| `message_bob_driver_b` | `message_bob_driver_b()` | Bob sends Move B |
| `message_bob_driver_c` | `message_bob_driver_c()` | Bob receives Move C |

## For More Complex Games

See the RPS (Rock Paper Scissors) implementation in ChiaGaming/clsp/games/rps/ for:
- Commitment schemes (hash reveal pattern)
- Winner determination
- Dynamic split calculation
