name: Feature or rulebook idea
description: Suggest a feature, a new language or a new rule group for HalalScan.
title: "[Idea] "
body:
  - type: textarea
    id: problem
    attributes:
      label: What problem would this solve?
      placeholder: When I shop in ..., I struggle to ...
    validations:
      required: true
  - type: textarea
    id: idea
    attributes:
      label: Your idea
      description: Describe the change and, for rulebook ideas, include sources or label examples.
    validations:
      required: true
  - type: textarea
    id: alternatives
    attributes:
      label: Alternatives or extra context
    validations:
      required: false
  - type: checkboxes
    id: confirm
    attributes:
      label: Scope check
      options:
        - label: I understand HalalScan must not claim to issue fatwas, laboratory results or verified certificates.
          required: true
