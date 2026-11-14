extends "res://Player/Player.gd"

# Reuse STOMPER's movement/state machine; the preview owns its pause/menu input.
func _physics_process(_delta) -> void:
	if is_input_active and Input.is_action_just_pressed(jump_button):
		_jump_buffer_timer.start()
